#ifndef BLITZNEXT_BB_SYSTEM_H
#define BLITZNEXT_BB_SYSTEM_H

#include <chrono>
#include <ctime>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <iostream>
#include <thread>
#include <unordered_map>
#include "bb_string.h"
#include "bb_path.h"     // bb_wide_from_

// Takt fuer Plugins (PLUGINS.md, Hook `frame`): in jedem Flip und waehrend
// das Programm wartet (Delay, WaitTimer, WaitKey, WaitMouse, WaitJoy,
// VWait). Gesetzt von bb_plugin.h, nur wenn ein benutztes Plugin den Hook
// hat; sonst kostet er einen Vergleich.
inline void (*bb_plugin_frame_hook_)() = nullptr;
inline void bb_plugin_tick_() {
  if (bb_plugin_frame_hook_) bb_plugin_frame_hook_();
  if (bb_debugged_()) bb_debugger_->tick();   // "Anhalten" in der IDE
}

// ---- Command-line storage (filled by bbInit) ----

inline int    bb_argc_ = 0;
inline char** bb_argv_ = nullptr;

#ifdef _WIN32
  #include <mmsystem.h>  // timeBeginPeriod (winmm, von blitzcc gelinkt)
#endif

// ---- Time Functions ----

// BUG-247: MilliSecs = Startwert + Laufzeit des Programms.
//
// Das Original gibt timeGetTime() zurueck, die Laufzeit des Rechners als
// 32-Bit-Wert: nach 24,8 Tagen Betrieb wird sie negativ. Abstaende
// (MilliSecs() - t0) ueberstehen das (-fwrapv), Vergleiche mit Fristen
// (If MilliSecs() < bis) nicht: jede alte Frist liegt dann wieder in der
// Zukunft. Deshalb zaehlt die Uhr ab dem Programmstart, beginnend bei der
// Laufzeit des Rechners modulo 2^28 (0 bis 3,1 Tage). Negativ wird sie erst,
// wenn dasselbe Programm mindestens 21,7 Tage am Stueck laeuft.
//
// Der Startwert haengt weiter von der Systemzeit ab (BUG-234): sonst bekaeme
// SeedRnd MilliSecs() am Programmanfang bei jedem Start fast denselben Wert.
//
// BLTZNXT_MILLISECS_START setzt den Startwert, um ein Programm am Umlauf zu
// pruefen (z.B. 2147480000: nach 3,6 s wird MilliSecs negativ).
//
// Haelt der Debugger das Programm an, steht die Uhr mit (DEBUGGER.md, Frage 6):
// sonst machte ein Spiel, das mit Zeitabstaenden rechnet, danach einen Satz.
inline const std::chrono::steady_clock::time_point bb_ms_start_ =
  std::chrono::steady_clock::now();
inline const long long bb_ms_base_ = [] {
  if (const char *e = std::getenv("BLTZNXT_MILLISECS_START"); e && *e)
    return std::strtoll(e, nullptr, 10);
  // steady_clock zaehlt unter Windows (QPC) und Linux seit dem Systemstart
  return static_cast<long long>(std::chrono::duration_cast<std::chrono::milliseconds>(
    std::chrono::steady_clock::now().time_since_epoch()).count() & ((1LL << 28) - 1));
}();

int bb_MilliSecs() {
  const long long ran = std::chrono::duration_cast<std::chrono::milliseconds>(
    std::chrono::steady_clock::now() - bb_ms_start_).count();
  // 32 Bit wie im Original; der Umlauf ist gewollt, Abstaende stimmen weiter
  return static_cast<int>(static_cast<uint32_t>(bb_ms_base_ + ran - bb_halted_ms_));
}

// Die Uhr fuer Timer und Delay, ohne die Zeit im Debugger
inline std::chrono::steady_clock::time_point bb_now_() {
  return std::chrono::steady_clock::now() - std::chrono::milliseconds(bb_halted_ms_);
}

// Returns current date as "DD Mon YYYY" (e.g. "23 Feb 2026")
bbString bb_CurrentDate() {
  std::time_t t = std::time(nullptr);
  char buf[32];
  std::strftime(buf, sizeof(buf), "%d %b %Y", std::localtime(&t));
  return buf;
}

// Returns current time as "HH:MM:SS" (e.g. "14:30:45")
bbString bb_CurrentTime() {
  std::time_t t = std::time(nullptr);
  char buf[16];
  std::strftime(buf, sizeof(buf), "%H:%M:%S", std::localtime(&t));
  return buf;
}

// ---- Timer Objects ----
//
// bb_CreateTimer(hz)    → int handle; ticks at hz times per second
// bb_WaitTimer(handle)  → blocks until next tick; returns ticks elapsed
// bb_FreeTimer(handle)  → releases the timer

struct bb_Timer_ {
  std::chrono::milliseconds                period;
  std::chrono::steady_clock::time_point    next_tick;
};

inline std::unordered_map<int, bb_Timer_> bb_timers_;
inline int                                bb_timer_next_id_ = 1;

int bb_CreateTimer(int hz) {
  if (hz <= 0) hz = 1;
  int id = bb_timer_next_id_++;
  bb_Timer_ t;
  t.period    = std::chrono::milliseconds(1000 / hz);
  t.next_tick = bb_now_() + t.period;
  bb_timers_[id] = t;
  return id;
}

// Returns number of ticks elapsed since previous call (≥1).
// If already past one or more tick deadlines, catches up and returns that count.
int bb_WaitTimer(int handle) {
  auto it = bb_timers_.find(handle);
  if (it == bb_timers_.end()) return 0;
  auto &t = it->second;
  bb_plugin_tick_();   // Hook `frame` der Plugins (PLUGINS.md)
  auto now = bb_now_();
  if (now < t.next_tick) {
    std::this_thread::sleep_for(t.next_tick - now);
    t.next_tick += t.period;
    return 1;
  }
  // Already past one or more ticks — count and advance without sleeping.
  int ticks = 0;
  while (t.next_tick <= now) {
    t.next_tick += t.period;
    ++ticks;
  }
  return ticks;
}

void bb_FreeTimer(int handle) {
  bb_timers_.erase(handle);
}

// ---- Delay (Sleep) ----

#ifdef _WIN32
#include <windows.h>
#include <shellapi.h>   // ShellExecuteW (ExecFile)
inline void bb_sleep_ms_(int ms) { Sleep(static_cast<DWORD>(ms)); }
#else
#include <unistd.h>
#include <sys/wait.h>      // ExecFile: waitpid
#include <filesystem>
#include <SDL3/SDL.h>      // Notify/Confirm/Proceed: SDL_ShowMessageBox
#include <vector>
inline void bb_sleep_ms_(int ms) { usleep(static_cast<useconds_t>(ms) * 1000u); }
#endif

// Ereignisse abholen, solange ein Fenster offen ist; gesetzt von
// bb_graphics2d.h.
inline void (*bb_idle_hook_)() = nullptr;

// Wie gxRuntime::delay: in Schritten von hoechstens 100 ms schlafen und
// davor jeweils Nachrichten abholen. Erst dabei erscheint, was in den
// Frontpuffer gezeichnet wurde (BUG-219).
void bb_Delay(int ms) {
  if (!bb_idle_hook_ && !bb_plugin_frame_hook_ && !bb_debugged_()) { if (ms > 0) bb_sleep_ms_(ms); return; }
  const auto end = bb_now_() + std::chrono::milliseconds(ms);
  for (;;) {
    if (bb_idle_hook_) bb_idle_hook_();
    bb_plugin_tick_();
    const auto left = std::chrono::duration_cast<std::chrono::milliseconds>(
        end - bb_now_()).count();
    if (left <= 0) return;
    bb_sleep_ms_(static_cast<int>(left > 100 ? 100 : left));
  }
}

// ---- System / Process Functions ----

// Stores window title for later use by SDL3; no-op in console mode.
// bb_title_update_hook_ is set by bb_graphics2d.h once a window exists,
// so calling AppTitle() after Graphics() also updates the live window title.
inline bbString bb_app_title_;
inline void (*bb_title_update_hook_)(const char*) = nullptr;
// Der zweite Parameter ist die Rueckfrage beim Schliessen des Fensters - im
// Original `AppTitle title$[,close_prompt$]`. Wir merken sie uns; ausgewertet
// wird sie noch nicht, weil unsere SDL-Schicht das Fenster ohne Rueckfrage
// schliesst (BUG-44).
inline bbString bb_app_close_prompt_;
void bb_AppTitle(const bbString &title, const bbString &close_prompt) {
  bb_app_title_ = title;
  bb_app_close_prompt_ = close_prompt;
  if (bb_title_update_hook_) bb_title_update_hook_(title.c_str());
}

// CommandLine wie im Original: lpCmdLine von WinMain, also die Befehlszeile
// ab dem ersten Zeichen nach dem Programmnamen, so wie sie getippt wurde -
// Anfuehrungszeichen bleiben stehen. Gemessen 2026-12-14 an Blitz3D:
// `prog one "two words"` gibt `one "two words"`. Bis BUG-250 setzte BLTZNXT
// argv[1..] mit Leerzeichen zusammen und verlor die Anfuehrungszeichen, ein
// Programm konnte "two words" nicht mehr von zwei Angaben unterscheiden.
// Linux kennt keine Befehlszeile, nur argv: Angaben mit Leerraum oder leere
// bekommen dort Anfuehrungszeichen, damit das Ergebnis dasselbe ist.
bbString bb_CommandLine() {
#ifdef _WIN32
  const char *p = GetCommandLineA();
  if (*p == '"') {
    ++p;
    while (*p && *p != '"') ++p;
    if (*p) ++p;
  } else {
    while (static_cast<unsigned char>(*p) > ' ') ++p;
  }
  while (*p && static_cast<unsigned char>(*p) <= ' ') ++p;
  return bbString(p);
#else
  bbString result;
  for (int i = 1; i < bb_argc_; ++i) {
    if (i > 1) result += " ";
    const bbString a = bb_arg_text_(bb_argv_[i]);   // UTF-8 -> Windows-1252
    if (a.empty() || a.find_first_of(" \t") != bbString::npos) result += "\"" + a + "\"";
    else result += a;
  }
  return result;
#endif
}

// Runs an external program via the OS shell.
// Ohne Rueckgabewert: im Original ist `ExecFile command$` eine Anweisung
// (BUG-44).
// Wie gxRuntime::execute (BUG-210): Befehl und Parameter trennen - ein Befehl in
// Anfuehrungszeichen oder bis zum ersten Leerzeichen - und ueber ShellExecute
// starten. Das kehrt sofort zurueck und oeffnet ueber die Dateizuordnung auch
// Dokumente und Webadressen ("ExecFile \"http://...\""). Bis dahin hielt
// std::system das Spiel an, bis das Programm endete, und oeffnete ein
// Konsolenfenster.
void bb_ExecFile(const bbString &command) {
  bbString cmd = command, params;
  while (!cmd.empty() && cmd[0] == ' ') cmd.erase(0, 1);
  if (cmd.empty()) return;
  if (cmd[0] == '"') {
    const size_t n = cmd.find('"', 1);
    if (n != bbString::npos) { params = cmd.substr(n + 1); cmd = cmd.substr(1, n - 1); }
  } else {
    const size_t n = cmd.find(' ');
    if (n != bbString::npos) { params = cmd.substr(n + 1); cmd = cmd.substr(0, n); }
  }
  while (!params.empty() && params.front() == ' ') params.erase(0, 1);
  while (!params.empty() && params.back() == ' ') params.pop_back();
#ifdef _WIN32
  const std::wstring wc = bb_wide_from_(cmd, CP_ACP), wp = bb_wide_from_(params, CP_ACP);
  ShellExecuteW(GetDesktopWindow(), nullptr, wc.c_str(), params.empty() ? nullptr : wp.c_str(),
                nullptr, SW_SHOW);
#else
  // Ohne Shell und ohne zu warten: ein Programm (auch aus dem PATH) mit
  // seinen Parametern direkt; eine Webadresse, ein Dokument oder ein Programm,
  // das nicht startet, ueber xdg-open - das Gegenstueck zur Dateizuordnung
  // von ShellExecute. Doppelter fork, damit kein Zombie bleibt.
  // Der Pfad wie bei den Dateibefehlen (Backslash, Schreibung); ein altes
  // Programm startet "bin\hilfe.exe", unter Linux heisst es "bin/hilfe".
  std::string exe = cmd;
  if (cmd.find("://") == bbString::npos) {
    exe = bb_os_path_(cmd);
    if (!bb_os_exists_(exe) && exe.size() > 4) {
      std::string low = exe.substr(exe.size() - 4);
      for (char &c : low) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
      if (low == ".exe" && bb_os_exists_(bb_os_path_(cmd.substr(0, cmd.size() - 4))))
        exe = bb_os_path_(cmd.substr(0, cmd.size() - 4));
    }
    // ohne '/' sucht execvp im PATH; ein Programm im Arbeitsordner braucht "./"
    if (exe.find('/') == std::string::npos && bb_os_exists_(exe)) exe = "./" + exe;
  }
  std::vector<std::string> args;
  const bool open = cmd.find("://") != bbString::npos ||
                    (std::filesystem::is_regular_file(exe) && access(exe.c_str(), X_OK) != 0);
  if (!open) {
    args.push_back(exe);
    std::string cur;
    bool quoted = false, any = false;
    for (char c : params) {
      if (c == '"') { quoted = !quoted; any = true; continue; }
      if (c == ' ' && !quoted) {
        if (any) { args.push_back(cur); cur.clear(); any = false; }
        continue;
      }
      cur += c;
      any = true;
    }
    if (any) args.push_back(cur);
  }
  const pid_t pid = fork();
  if (pid == 0) {
    setsid();
    if (fork() == 0) {
      if (!open) {
        std::vector<char *> argv;
        for (auto &a : args) argv.push_back(&a[0]);
        argv.push_back(nullptr);
        execvp(argv[0], argv.data());
      }
      execlp("xdg-open", "xdg-open", exe.c_str(), static_cast<char *>(nullptr));
      _exit(127);
    }
    _exit(0);
  }
  if (pid > 0) waitpid(pid, nullptr, 0);
#endif
}

// DebugLog schreibt im Original ins Protokoll des IDE-Debuggers
// (gx_runtime->debugLog); ohne angehaengten Debugger geschieht nichts
// Sichtbares und das Programm laeuft weiter. Ohne Debugger geht die Zeile hier
// auf stderr - wie RuntimeError - und die Programmausgabe auf stdout bleibt
// unberuehrt.
void bb_DebugLog(const bbString &text) {
  if (bb_debugger_ && bb_debugger_->log(text)) return;
  std::cerr << text << "\n";
}

// Stop haelt im Original den Debugger an (gx_runtime->debugStop). Ohne
// Debugger setzt das Original das Programm aus, bis das Fenster neu
// aktiviert wird (forceSuspend, gemessen 2026-10-04); das nuetzt ohne
// Debugger niemandem, darum laeuft es hier weiter (Nutzerentscheidung
// 2026-10-04). RuntimeStats schreibt im Original Zahlen ins Protokoll des
// Debuggers. Ein Release-Bau hat keinen, beide tun dort nichts (BUG-195).
void bb_Stop()         { if (bb_debugger_) bb_debugger_->stop(); }
void bb_RuntimeStats() { if (bb_debugger_) bb_debugger_->stats(); }

// Prints an error message to stderr and terminates the program.
void bb_RuntimeError(const bbString &msg) {
  if (bb_debugger_) std::cerr << bb_debugger_->error(msg);
  else              std::cerr << "Runtime Error: " << msg << "\n";
  std::exit(1);
}

// Environment variable access.
bbString bb_GetEnv(const bbString &key) {
  const char *val = std::getenv(key.c_str());
  return val ? bbString(val) : bbString("");
}

void bb_SetEnv(const bbString &key, const bbString &val) {
#ifdef _WIN32
  _putenv_s(key.c_str(), val.c_str());
#else
  setenv(key.c_str(), val.c_str(), 1);
#endif
}

// SystemProperty wie gxRuntime::systemProperty (BUG-122): bis dahin immer
// leer, und Programme, die mit "appdir" oder "tempdir" Pfade bauen, fanden
// ihre Dateien nicht. Gemessen an Blitz3D 11.8 unter Windows 11: cpu "Intel",
// os leer (GetVersionEx meldet 6.2, das kennt die Tabelle nicht), Ordner mit
// abschliessendem Backslash, apphwnd/apphinstance nie leer, die D3D7-Zeiger
// ohne Grafik "0". Die gibt es hier nicht, sie bleiben "0".
inline void *bb_window_hwnd_();   // bb_sdl.h - das HWND des Programmfensters

bbString bb_SystemProperty(const bbString &prop) {
  bbString t = prop;
  for (auto &c : t) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
  auto toDir = [](bbString d) {
    if (!d.empty() && d.back() != '\\') d += '\\';
    return d;
  };
  if (t == "cpu") return "Intel";
  // "language": Sprache der Oberflaeche als ISO-639-1-Kuerzel ("de", "en"),
  // eine BlitzNext-Erweiterung (Netchat, samples/netchat/KONZEPT.md). Windows:
  // GetUserDefaultUILanguage; Linux: LC_ALL, LC_MESSAGES, LANG. Leer, wenn
  // nichts bekannt ist (Linux "C"/"POSIX").
  if (t == "language") {
    bbString r;
#ifdef _WIN32
    wchar_t wname[LOCALE_NAME_MAX_LENGTH] = {};
    if (LCIDToLocaleName(MAKELCID(GetUserDefaultUILanguage(), SORT_DEFAULT), wname,
                         LOCALE_NAME_MAX_LENGTH, 0) <= 0)
      return "";
    for (int i = 0; wname[i] >= L'A' && wname[i] <= L'z'; ++i)
      r += static_cast<char>(std::tolower(static_cast<int>(wname[i])));
#else
    const char *v = nullptr;
    for (const char *k : {"LC_ALL", "LC_MESSAGES", "LANG"}) {
      v = std::getenv(k);
      if (v && *v) break;
      v = nullptr;
    }
    if (!v) return "";
    for (int i = 0; std::isalpha(static_cast<unsigned char>(v[i])); ++i)
      r += static_cast<char>(std::tolower(static_cast<unsigned char>(v[i])));
    if (r == "c" || r == "posix") return "";
#endif
    return r;
  }
  if (t == "direct3d7" || t == "direct3ddevice7" || t == "directdraw7" ||
      t == "directinput7")
    return "0";
#ifdef _WIN32
  char buff[MAX_PATH + 1];
  if (t == "os") {
    OSVERSIONINFOA vi = {};
    vi.dwOSVersionInfoSize = sizeof(vi);
    if (!GetVersionExA(&vi)) return "";
    switch (vi.dwMajorVersion) {
      case 3: if (vi.dwMinorVersion == 51) return "Windows NT 3.1"; break;
      case 4:
        if (vi.dwMinorVersion == 0)  return "Windows 95";
        if (vi.dwMinorVersion == 10) return "Windows 98";
        if (vi.dwMinorVersion == 90) return "Windows ME";
        break;
      case 5:
        if (vi.dwMinorVersion == 0) return "Windows 2000";
        if (vi.dwMinorVersion == 1) return "Windows XP";
        if (vi.dwMinorVersion == 2) return "Windows Server 2003";
        break;
      case 6:
        if (vi.dwMinorVersion == 0) return "Windows Vista";
        if (vi.dwMinorVersion == 1) return "Windows 7";
        break;
    }
    return "";
  }
  if (t == "appdir") {
    const DWORD n = GetModuleFileNameA(nullptr, buff, MAX_PATH);
    if (!n) return "";
    bbString d(buff, n);
    const size_t k = d.find_last_of('\\');
    if (k != bbString::npos) d = d.substr(0, k);
    return toDir(d);
  }
  if (t == "apphwnd")
    return std::to_string(static_cast<long long>(reinterpret_cast<intptr_t>(bb_window_hwnd_())));
  if (t == "apphinstance")
    return std::to_string(static_cast<long long>(reinterpret_cast<intptr_t>(GetModuleHandleA(nullptr))));
  if (t == "windowsdir" && GetWindowsDirectoryA(buff, MAX_PATH)) return toDir(buff);
  if (t == "systemdir" && GetSystemDirectoryA(buff, MAX_PATH)) return toDir(buff);
  if (t == "tempdir" && GetTempPathA(MAX_PATH, buff)) return toDir(buff);
#else
  // Linux: Ordner mit abschliessendem '/'. "os" bleibt leer wie im Original
  // unter jedem Windows nach 7; apphwnd/apphinstance sind nie leer.
  auto toDirSlash = [](bbString d) {
    if (!d.empty() && d.back() != '/') d += '/';
    return d;
  };
  if (t == "appdir") {
    std::error_code ec;
    const std::filesystem::path self = std::filesystem::read_symlink("/proc/self/exe", ec);
    return ec ? bbString() : toDirSlash(self.parent_path().string());
  }
  if (t == "tempdir") {
    const char *tmp = std::getenv("TMPDIR");
    return toDirSlash(tmp && *tmp ? tmp : "/tmp");
  }
  if (t == "apphwnd" || t == "apphinstance") return "0";
#endif
  return "";
}

// ShowPointer / HidePointer stehen in bb_input.h (BUG-124).

// CallDLL — advanced stub: logs the call and returns 0.
int bb_CallDLL(const bbString &dll, const bbString &func,
                      int, int) {
  std::cerr << "[stub] CallDLL \"" << dll << "\", \"" << func << "\"\n";
  return 0;
}

// ---- Message Dialogs (BlitzPlus) ----
//
// Wie BlitzPlus (gui/gui.cpp, win32gui/win32gui.cpp; sys_link.cpp:
// "Notify$text%serious=0", "%Confirm$text%serious=0", "%Proceed$text%serious=0"):
//   Notify   OK                    -> nichts
//   Confirm  OK / Abbrechen        -> 1 / 0
//   Proceed  Ja / Nein / Abbrechen -> 1 / 0 / -1
// serious <> 0 zeigt das Warnsymbol statt des Info-Symbols. Bis BUG-249 waren
// Confirm (Ja/Nein) und Proceed (OK/Abbrechen) vertauscht, Proceed konnte
// kein -1 liefern und serious fehlte.

#ifdef _WIN32
inline int bb_msgbox_(const bbString &msg, int serious, UINT buttons) {
  return MessageBoxA(static_cast<HWND>(bb_window_hwnd_()), msg.c_str(), bb_app_title_.c_str(),
                     buttons | (serious ? MB_ICONWARNING : MB_ICONINFORMATION) |
                         MB_APPLMODAL | MB_TOPMOST);
}
void bb_Notify(const bbString &msg, int serious) { bb_msgbox_(msg, serious, MB_OK); }
int bb_Confirm(const bbString &msg, int serious) {
  return bb_msgbox_(msg, serious, MB_OKCANCEL) == IDOK ? 1 : 0;
}
int bb_Proceed(const bbString &msg, int serious) {
  const int n = bb_msgbox_(msg, serious, MB_YESNOCANCEL);
  return n == IDYES ? 1 : n == IDNO ? 0 : -1;
}
#else
// Linux: Dialoge ueber SDL (X11/Wayland). Geht keiner auf (kein Bildschirm),
// steht die Meldung auf stderr und die Antwort ist die erste Taste.
// buttons: {Text, Rueckgabe}; der erste ist Enter, der letzte Escape.
inline int bb_msgbox_(const bbString &msg, Uint32 icon,
                      std::initializer_list<std::pair<const char *, int>> buttons) {
  std::vector<SDL_MessageBoxButtonData> b;
  for (const auto &[text, id] : buttons) {
    SDL_MessageBoxButtonData d{};
    d.buttonID = id;
    d.text = text;
    b.push_back(d);
  }
  b.front().flags |= SDL_MESSAGEBOX_BUTTON_RETURNKEY_DEFAULT;
  b.back().flags  |= SDL_MESSAGEBOX_BUTTON_ESCAPEKEY_DEFAULT;
  const std::string title = bb_utf8_(bb_app_title_.empty() ? bbString("BLTZNXT") : bb_app_title_);
  const std::string text = bb_utf8_(msg);
  SDL_MessageBoxData data{};
  data.flags = icon;
  data.title = title.c_str();
  data.message = text.c_str();
  data.numbuttons = static_cast<int>(b.size());
  data.buttons = b.data();
  int id = -1;
  if (!SDL_ShowMessageBox(&data, &id) || id < 0) {
    std::cerr << "[" << title << "] " << msg << "\n";
    return buttons.begin()->second;
  }
  return id;
}
inline Uint32 bb_msgbox_icon_(int serious) {
  return serious ? SDL_MESSAGEBOX_WARNING : SDL_MESSAGEBOX_INFORMATION;
}
void bb_Notify(const bbString &msg, int serious) {
  bb_msgbox_(msg, bb_msgbox_icon_(serious), {{"OK", 1}});
}
int bb_Confirm(const bbString &msg, int serious) {
  return bb_msgbox_(msg, bb_msgbox_icon_(serious), {{"OK", 1}, {"Cancel", 0}});
}
int bb_Proceed(const bbString &msg, int serious) {
  return bb_msgbox_(msg, bb_msgbox_icon_(serious), {{"Yes", 1}, {"No", 0}, {"Cancel", -1}});
}
#endif

#endif // BLITZNEXT_BB_SYSTEM_H
