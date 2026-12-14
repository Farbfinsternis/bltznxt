#ifndef BLITZNEXT_BB_RUNTIME_H
#define BLITZNEXT_BB_RUNTIME_H

// Was das Programm sieht, zuerst: g++ prueft so jede Definition eines
// Befehls gegen ihre Deklaration (SPEED.md)
#include "bb_api.h"

#include <cstdio>
#include <iostream>
#include <vector>
#include <array>     // feste Arrays: "Local a[3]" wird std::array (BUG-59)
#include <type_traits>  // bb_DataVal: ein Konversionsoperator statt vier
#ifdef _WIN32
#include <winsock2.h>  // vor jedem windows.h, sonst bricht bb_socket.h (TCP)
#endif
#include "bb_string.h"  // bbString typedef + string functions
#include "bb_math.h"    // math functions + Pi constant
#include "bb_system.h"  // MilliSecs, CurrentDate, CurrentTime, Delay
#include "bb_object.h"  // Referenzen auf Type-Objekte (BUG-104)
#include "bb_file.h"    // OpenFile, ReadFile, WriteFile, CloseFile, Seek, Eof
#include "bb_bank.h"    // CreateBank, FreeBank, BankSize, Peek/Poke, ReadBytes/WriteBytes
#include "bb_socket.h"  // TCP-Streams, DottedIP, HostIP
#include "bb_net.h"     // Mehrspieler: StartNetGame ... NetMsgData, FindNetGames
#include "bb_sdl.h"     // SDL3 init/quit, PollEvents, WaitKey, key state arrays
#include "bb_input.h"   // Keyboard + Mouse + Joystick input API
#include "bb_sound.h"   // Sound loading, playback, looping, channel control
#include "bb_graphics2d.h" // Graphics(), GraphicsWidth/Height/Depth/Rate, VidMem stubs
#include "bb_gfxmode.h"   // CountGfxModes3D/GfxModeWidth/... - Modus- und Treiberabfrage
#include "bb_image.h"      // LoadImage, CreateImage, DrawImage, ImageWidth/Height
#include "bb_graphics3d.h" // Graphics3D(), RenderWorld(), UpdateWorld(), GL loader
#include "bb_bsp.h"        // LoadBSP, BSPLighting, BSPAmbientLight (BUG-195)
#include "bb_movie.h"      // OpenMovie, DrawMovie, CloseMovie, MovieWidth/Height/Playing (BUG-195)

// ---- Lifecycle ----

#ifdef _WIN32
// Hardware-Ausnahmen enden wie im Original mit einer Laufzeitmeldung statt
// mit einem stummen Absturz: seTranslator in bbruntime_dll/bbruntime_dll.cpp
// ordnet dieselben vier Codes zu, alles andere wird "Unknown runtime
// exception". Vorher verlor "Print 7 / z" mit z = 0 sogar die schon
// geschriebene, noch gepufferte Ausgabe (BUG-164); bb_RuntimeError endet
// ueber exit(), das die Puffer leert.
inline const char *bb_seh_message_(DWORD code) {
  switch (code) {
    case EXCEPTION_INT_DIVIDE_BY_ZERO:  return "Integer divide by zero";
    case EXCEPTION_ACCESS_VIOLATION:    return "Memory access violation";
    case EXCEPTION_ILLEGAL_INSTRUCTION: return "Illegal instruction";
    case EXCEPTION_STACK_OVERFLOW:      return "Stack overflow!";
  }
  return "Unknown runtime exception";
}
inline LONG WINAPI bb_seh_filter_(EXCEPTION_POINTERS *p) {
  bb_crashed_ = true;
  bb_RuntimeError(bb_seh_message_(p->ExceptionRecord->ExceptionCode));
  return EXCEPTION_EXECUTE_HANDLER;
}
// Die beiden Ganzzahl-Ausnahmen muessen vorne abgefangen werden: die
// MinGW-Laufzeit behandelt sie sonst selbst - Division durch 0 als SIGFPE mit
// stummem Abbruch, "-2147483648 / -1" (EXCEPTION_INT_OVERFLOW) sogar mit
// endloser Wiederholung der Anweisung. Beide loest kein Code absichtlich
// aus; Zugriffsfehler dagegen fangen manche Grafiktreiber intern selbst ab,
// die bleiben beim Filter fuer unbehandelte Ausnahmen.
inline LONG WINAPI bb_seh_vectored_(EXCEPTION_POINTERS *p) {
  const DWORD code = p->ExceptionRecord->ExceptionCode;
  if (code == EXCEPTION_INT_DIVIDE_BY_ZERO || code == EXCEPTION_INT_OVERFLOW)
    bb_RuntimeError(bb_seh_message_(code));
  return EXCEPTION_CONTINUE_SEARCH;
}
#else
// Dasselbe unter Linux ueber Signale: ohne Handler endete "Print 7 / z" mit
// z = 0 als "Floating point exception" samt Speicherabzug, und die schon
// geschriebene, gepufferte Ausgabe ging verloren. Die Meldungen sind die des
// Originals. Der Handler laeuft auf einem eigenen Stapel, sonst kaeme er bei
// einem Stapelueberlauf gar nicht mehr zum Zug; einen Ueberlauf erkennt er an
// der Fehleradresse knapp unterhalb des Stapels.
#include <csignal>
#include <sys/resource.h>
namespace bb_sig_ {
inline char *stack_top = nullptr;
inline size_t stack_limit = 8u << 20;
inline const char *message(int sig, const siginfo_t *si) {
  switch (sig) {
    case SIGFPE:
      return (si->si_code == FPE_INTDIV || si->si_code == FPE_INTOVF)
                 ? "Integer divide by zero" : "Unknown runtime exception";
    case SIGSEGV:
    case SIGBUS: {
      const char *a = static_cast<const char *>(si->si_addr);
      if (stack_top && a && a < stack_top && a + stack_limit + (1u << 20) > stack_top)
        return "Stack overflow!";
      return "Memory access violation";
    }
    case SIGILL: return "Illegal instruction";
  }
  return "Unknown runtime exception";
}
inline void handler(int sig, siginfo_t *si, void *) {
  // Ein zweiter Fehler waehrend der Meldung endet wie ohne Handler.
  std::signal(SIGSEGV, SIG_DFL); std::signal(SIGBUS, SIG_DFL);
  std::signal(SIGFPE, SIG_DFL);  std::signal(SIGILL, SIG_DFL);
  bb_crashed_ = sig != SIGFPE;   // eine Division durch 0 steht im Programm selbst
  bb_RuntimeError(message(sig, si));
}
inline void install() {
  char here;
  stack_top = &here;
  rlimit rl{};
  if (getrlimit(RLIMIT_STACK, &rl) == 0 && rl.rlim_cur != RLIM_INFINITY)
    stack_limit = static_cast<size_t>(rl.rlim_cur);
  // Nie freigegeben: exit() laeuft nach einem Fehler noch auf diesem Stapel.
  // Gross genug fuer den Debugger, der hier auch das Fenster bedient.
  constexpr size_t alt_size = 1u << 18;
  static char *const alt = new char[alt_size];
  stack_t ss{};
  ss.ss_sp = alt;
  ss.ss_size = alt_size;
  sigaltstack(&ss, nullptr);
  struct sigaction sa{};
  sa.sa_sigaction = handler;
  sa.sa_flags = SA_SIGINFO | SA_ONSTACK;
  sigemptyset(&sa.sa_mask);
  for (int s : {SIGFPE, SIGSEGV, SIGBUS, SIGILL}) sigaction(s, &sa, nullptr);
}
} // namespace bb_sig_
#endif

void bbInit(int argc, char** argv) {
  bb_argc_ = argc;
  bb_argv_ = argv;
#ifdef _WIN32
  AddVectoredExceptionHandler(1, bb_seh_vectored_);
  SetUnhandledExceptionFilter(bb_seh_filter_);
  // Nach einem Stapelueberlauf bleibt der Meldung sonst zu wenig Stapel, und
  // das Programm endet stumm, samt der noch gepufferten Ausgabe
  ULONG reserve = 64 * 1024;
  SetThreadStackGuarantee(&reserve);
  // Ein Programm mit Graphics ist ein Fensterprogramm (blitzcc linkt es mit
  // -mwindows) und hat keine eigene Konsole, wie in Blitz3D. Aus einem
  // Terminal gestartet, schreibt es Print und Meldungen trotzdem dorthin;
  // ist die Ausgabe umgeleitet (Datei, Pipe), bleibt sie, wo sie ist.
  auto no_out = [](DWORD std) {
    const HANDLE h = GetStdHandle(std);
    return !h || h == INVALID_HANDLE_VALUE || GetFileType(h) == FILE_TYPE_UNKNOWN;
  };
  const bool out_missing = no_out(STD_OUTPUT_HANDLE), err_missing = no_out(STD_ERROR_HANDLE);
  // Eine Konsole ohne Fenster (blitzcc aus der BLTZNXT-IDE) nimmt
  // bb_attach_parent_console_ nicht: dort sieht niemand den Text (BUG-242).
  if ((out_missing || err_missing) && bb_attach_parent_console_()) {
    if (out_missing) freopen("CONOUT$", "w", stdout);
    if (err_missing) freopen("CONOUT$", "w", stderr);
  }
  // Eine Konsole (eigene oder die des Terminals) zeigt Print und liest Input$
  // in der ANSI-Codepage, wie die Strings im Programm (BUG-203).
  bb_console_ansi_();
#else
  bb_sig_::install();
#endif
  // SDL is initialised lazily by bb_sdl_ensure_() when a window is first needed.
#ifdef _WIN32
  // Set Windows timer resolution to 1ms so WaitTimer / sleep_until are accurate.
  // Default Windows resolution is ~15.6ms (64Hz), causing WaitTimer jitter.
  timeBeginPeriod(1);
#endif
}
void bbEnd() {
#ifdef _WIN32
  timeEndPeriod(1);
#endif
  bb_net_quit_();    // leave a network game (BYE to the others)
  bb_socket_quit_(); // close open TCP streams and servers
  bb_file_quit_();  // close open file + dir handles
  bb_bank_quit_();  // free remaining bank handles
  bb_snd_quit_();   // close audio device + free sounds/channels
  bb_sdl_quit_();   // close joysticks, window, renderer, SDL
}

// ---- Output ----

// Accepts any printable type (int, float, bbString, …)
// Vor Graphics braucht Text ein Fenster: bb_console_ensure_ (bb_sdl.h).
// Text geht durch bb_console_text_: unter Linux bekommt ein Terminal UTF-8.
// Das Template bb_Print steht in bb_api.h (das Programm braucht seinen Koerper)
// und gibt hierueber aus (SPEED.md). text: echte Zeichenkette, unter Linux im
// Terminal als UTF-8; sonst schon vom Programm formatiert.
void bb_console_out_(const bbString &s, bool text, bool newline) {
  bb_console_ensure_();
  if (text) std::cout << bb_console_text_(s); else std::cout << s;
  if (newline) std::cout << "\n"; else std::cout << std::flush;
  if (bb_window_) bb_gfx_print_(s, newline);   // ins Grafikfenster (BUG-252)
}
// Print nimmt im Original einen String; eine Kommazahl geht also durch
// ftoa wie bei Str() - "Print 2.0" schreibt "2.0" (BUG-68).
void bb_Print(float val)  { bb_console_out_(bb_Str((double)val), false, true); }
void bb_Print(double val) { bb_console_out_(bb_Str(val), false, true); }
void bb_Print(const bb_Ext &val) { bb_console_out_(bb_Str(static_cast<double>(val.v)), false, true); }

// `Print` ohne Argument gibt eine Leerzeile aus - im Original `Print
// [string$]`, eine der haeufigsten Formen ueberhaupt. Wir haben sie bis
// 2026-09-07 abgelehnt: 'Not enough parameters for Print' (BUG-44).
void bb_Print() { bb_console_out_(bbString(), false, true); }

// ---- Input ----
// bb_WaitKey() is defined in bb_sdl.h

bbString bb_Input(const bbString &prompt) {
  bbString got;
  if (bb_window_ && bb_gfx_input_(prompt, got)) return got;   // BUG-252
  bb_console_ensure_();
  if (!prompt.empty()) std::cout << bb_console_text_(prompt);
  std::string line;
  std::getline(std::cin, line);
  return bb_console_in_(line);
}

// Data / Read / Restore: bb_data.h (ueber bb_api.h, das Programm braucht es)

#endif // BLITZNEXT_BB_RUNTIME_H
