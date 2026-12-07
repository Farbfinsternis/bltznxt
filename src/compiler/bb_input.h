#ifndef BLITZNEXT_BB_INPUT_H
#define BLITZNEXT_BB_INPUT_H

#include "bb_sdl.h"
#include <array>

// ---- Blitz3D key code ↔ SDL_Scancode mapping ----
//
// Blitz3D uses DIK (DirectInput Key) codes — essentially PC/XT keyboard
// scan set 1 values (1–255).  SDL3 uses USB HID scancodes.
//
// bb_blitz_to_sdl_: Blitz3D code (1–255) → SDL_Scancode
// bb_sdl_to_blitz_: SDL_Scancode (0–511) → Blitz3D code (0 = unmapped)

inline const std::array<SDL_Scancode, 256> bb_blitz_to_sdl_ = []() {
  std::array<SDL_Scancode, 256> m{};  // default: SDL_SCANCODE_UNKNOWN = 0

  // Main keyboard — row by row (DIK layout matches US QWERTY)
  m[1]  = SDL_SCANCODE_ESCAPE;
  m[2]  = SDL_SCANCODE_1;         m[3]  = SDL_SCANCODE_2;
  m[4]  = SDL_SCANCODE_3;         m[5]  = SDL_SCANCODE_4;
  m[6]  = SDL_SCANCODE_5;         m[7]  = SDL_SCANCODE_6;
  m[8]  = SDL_SCANCODE_7;         m[9]  = SDL_SCANCODE_8;
  m[10] = SDL_SCANCODE_9;         m[11] = SDL_SCANCODE_0;
  m[12] = SDL_SCANCODE_MINUS;     m[13] = SDL_SCANCODE_EQUALS;
  m[14] = SDL_SCANCODE_BACKSPACE; m[15] = SDL_SCANCODE_TAB;

  m[16] = SDL_SCANCODE_Q;  m[17] = SDL_SCANCODE_W;  m[18] = SDL_SCANCODE_E;
  m[19] = SDL_SCANCODE_R;  m[20] = SDL_SCANCODE_T;  m[21] = SDL_SCANCODE_Y;
  m[22] = SDL_SCANCODE_U;  m[23] = SDL_SCANCODE_I;  m[24] = SDL_SCANCODE_O;
  m[25] = SDL_SCANCODE_P;
  m[26] = SDL_SCANCODE_LEFTBRACKET;  m[27] = SDL_SCANCODE_RIGHTBRACKET;
  m[28] = SDL_SCANCODE_RETURN;       m[29] = SDL_SCANCODE_LCTRL;

  m[30] = SDL_SCANCODE_A;  m[31] = SDL_SCANCODE_S;  m[32] = SDL_SCANCODE_D;
  m[33] = SDL_SCANCODE_F;  m[34] = SDL_SCANCODE_G;  m[35] = SDL_SCANCODE_H;
  m[36] = SDL_SCANCODE_J;  m[37] = SDL_SCANCODE_K;  m[38] = SDL_SCANCODE_L;
  m[39] = SDL_SCANCODE_SEMICOLON;  m[40] = SDL_SCANCODE_APOSTROPHE;
  m[41] = SDL_SCANCODE_GRAVE;      m[42] = SDL_SCANCODE_LSHIFT;
  m[43] = SDL_SCANCODE_BACKSLASH;

  m[44] = SDL_SCANCODE_Z;  m[45] = SDL_SCANCODE_X;  m[46] = SDL_SCANCODE_C;
  m[47] = SDL_SCANCODE_V;  m[48] = SDL_SCANCODE_B;  m[49] = SDL_SCANCODE_N;
  m[50] = SDL_SCANCODE_M;
  m[51] = SDL_SCANCODE_COMMA;  m[52] = SDL_SCANCODE_PERIOD;
  m[53] = SDL_SCANCODE_SLASH;  m[54] = SDL_SCANCODE_RSHIFT;

  m[55] = SDL_SCANCODE_KP_MULTIPLY;
  m[56] = SDL_SCANCODE_LALT;
  m[57] = SDL_SCANCODE_SPACE;
  m[58] = SDL_SCANCODE_CAPSLOCK;

  // Function keys
  m[59] = SDL_SCANCODE_F1;   m[60] = SDL_SCANCODE_F2;
  m[61] = SDL_SCANCODE_F3;   m[62] = SDL_SCANCODE_F4;
  m[63] = SDL_SCANCODE_F5;   m[64] = SDL_SCANCODE_F6;
  m[65] = SDL_SCANCODE_F7;   m[66] = SDL_SCANCODE_F8;
  m[67] = SDL_SCANCODE_F9;   m[68] = SDL_SCANCODE_F10;
  m[87] = SDL_SCANCODE_F11;  m[88] = SDL_SCANCODE_F12;

  // Numpad
  m[69] = SDL_SCANCODE_NUMLOCKCLEAR;  m[70] = SDL_SCANCODE_SCROLLLOCK;
  m[71] = SDL_SCANCODE_KP_7;          m[72] = SDL_SCANCODE_KP_8;
  m[73] = SDL_SCANCODE_KP_9;          m[74] = SDL_SCANCODE_KP_MINUS;
  m[75] = SDL_SCANCODE_KP_4;          m[76] = SDL_SCANCODE_KP_5;
  m[77] = SDL_SCANCODE_KP_6;          m[78] = SDL_SCANCODE_KP_PLUS;
  m[79] = SDL_SCANCODE_KP_1;          m[80] = SDL_SCANCODE_KP_2;
  m[81] = SDL_SCANCODE_KP_3;          m[82] = SDL_SCANCODE_KP_0;
  m[83] = SDL_SCANCODE_KP_PERIOD;
  m[156] = SDL_SCANCODE_KP_ENTER;
  m[181] = SDL_SCANCODE_KP_DIVIDE;

  // Right-side modifier keys
  m[157] = SDL_SCANCODE_RCTRL;
  m[183] = SDL_SCANCODE_PRINTSCREEN;
  m[184] = SDL_SCANCODE_RALT;
  m[197] = SDL_SCANCODE_PAUSE;

  // Navigation cluster (cursor keys + home/end/pgup/pgdn/ins/del)
  m[199] = SDL_SCANCODE_HOME;      m[200] = SDL_SCANCODE_UP;
  m[201] = SDL_SCANCODE_PAGEUP;    m[203] = SDL_SCANCODE_LEFT;
  m[205] = SDL_SCANCODE_RIGHT;     m[207] = SDL_SCANCODE_END;
  m[208] = SDL_SCANCODE_DOWN;      m[209] = SDL_SCANCODE_PAGEDOWN;
  m[210] = SDL_SCANCODE_INSERT;    m[211] = SDL_SCANCODE_DELETE;

  // Windows / application keys
  m[219] = SDL_SCANCODE_LGUI;
  m[220] = SDL_SCANCODE_RGUI;
  m[221] = SDL_SCANCODE_APPLICATION;

  return m;
}();

// Reverse map: SDL_Scancode (int, 0–511) → Blitz3D key code (0 = unmapped).
// Built at startup from bb_blitz_to_sdl_.
inline const std::array<int, 512> bb_sdl_to_blitz_ = []() {
  std::array<int, 512> m{};
  for (int bb = 1; bb < 256; ++bb) {
    int sc = (int)bb_blitz_to_sdl_[(size_t)bb];
    if (sc > 0 && sc < 512) m[(size_t)sc] = bb;
  }
  return m;
}();

// ---- Zeichen einer Taste (BUG-205) ----
//
// Nachbau von gxInput::toAscii (gxinput.cpp): GetKey und WaitKey liefern im
// Original nicht den Tastencode, sondern das Zeichen der Taste - mit dem
// Zustand von Shift/Strg/Alt im Moment des Aufrufs und nach der eingestellten
// Tastaturbelegung. Die Navigationstasten haben feste Codes, eine Taste ohne
// Zeichen (F1, Shift allein, Ziffernblock ohne NumLock) ergibt 0. Gemessen an
// Blitz3D 11.8 (build/bug205_20261025/zeichen): a 97, A 65, ! 33, ae 228,
// Escape 27, Enter 13, Backspace 8, Tab 9, Pfeile 28/29/31/30, Pos1..Bild ab
// 1..6, Strg+A 1. Unter Windows dieselben Aufrufe wie das Original
// (MapVirtualKey + ToAscii), sonst SDL.
inline int bb_key_to_ascii_(int code) {
  switch (code) {
    case 210: return 3;   // Einfg      ASC_INSERT
    case 211: return 4;   // Entf       ASC_DELETE
    case 199: return 1;   // Pos1       ASC_HOME
    case 207: return 2;   // Ende       ASC_END
    case 201: return 5;   // Bild auf   ASC_PAGEUP
    case 209: return 6;   // Bild ab    ASC_PAGEDOWN
    case 200: return 28;  // hoch       ASC_UP
    case 208: return 29;  // runter     ASC_DOWN
    case 203: return 31;  // links      ASC_LEFT
    case 205: return 30;  // rechts     ASC_RIGHT
  }
  if (code < 1 || code > 255) return 0;
  auto down = [](int dik) {
    const int sc = (int)bb_blitz_to_sdl_[(size_t)dik];
    return sc > 0 && bb_sdl_key_down_[sc];
  };
#ifdef _WIN32
  const UINT scan = (UINT)(code & 0x7f);
  const UINT virt = MapVirtualKeyA(scan, MAPVK_VSC_TO_VK);
  if (!virt) return 0;
  BYTE mat[256] = {};
  mat[VK_LSHIFT]   = down(42)  ? 0x80 : 0;
  mat[VK_RSHIFT]   = down(54)  ? 0x80 : 0;
  mat[VK_SHIFT]    = mat[VK_LSHIFT] | mat[VK_RSHIFT];
  mat[VK_LCONTROL] = down(29)  ? 0x80 : 0;
  mat[VK_RCONTROL] = down(157) ? 0x80 : 0;
  mat[VK_CONTROL]  = mat[VK_LCONTROL] | mat[VK_RCONTROL];
  mat[VK_LMENU]    = down(56)  ? 0x80 : 0;
  mat[VK_RMENU]    = down(184) ? 0x80 : 0;
  mat[VK_MENU]     = mat[VK_LMENU] | mat[VK_RMENU];
  WORD ch = 0;
  if (ToAscii(virt, scan, mat, &ch, 0) != 1) return 0;
  return ch & 255;
#else
  SDL_Keymod mod = SDL_KMOD_NONE;
  if (down(42) || down(54))  mod = (SDL_Keymod)(mod | SDL_KMOD_SHIFT);
  if (down(29) || down(157)) mod = (SDL_Keymod)(mod | SDL_KMOD_CTRL);
  if (down(56) || down(184)) mod = (SDL_Keymod)(mod | SDL_KMOD_ALT);
  const SDL_Keycode k = SDL_GetKeyFromScancode(bb_blitz_to_sdl_[(size_t)code], mod, false);
  if (k == SDLK_ESCAPE || k == SDLK_RETURN || k == SDLK_BACKSPACE || k == SDLK_TAB) return (int)k;
  if ((mod & SDL_KMOD_CTRL) && k >= 'a' && k <= 'z') return (int)(k - 'a' + 1);
  return (k >= 32 && k < 256) ? (int)k : 0;
#endif
}

// Naechste Taste aus der Warteschlange als Zeichen; 0, wenn die Schlange leer
// ist oder die Taste kein Zeichen ergibt (die Taste ist dann trotzdem
// verbraucht, wie im Original). *empty sagt, ob ueberhaupt eine da war.
inline int bb_key_queue_pop_ascii_(bool *empty) {
  if (bb_key_queue_head_ == bb_key_queue_tail_) { if (empty) *empty = true; return 0; }
  if (empty) *empty = false;
  const int sc = (int)bb_key_queue_buf_[bb_key_queue_head_];
  bb_key_queue_head_ = (bb_key_queue_head_ + 1) % BB_KEY_QUEUE_CAP;
  return (sc > 0 && sc < 512) ? bb_key_to_ascii_(bb_sdl_to_blitz_[(size_t)sc]) : 0;
}

// ---- Tasten aus der Konsole (BUG-214) ----
//
// Vor Graphics steht der Text bei uns in der Konsole, nicht in einem Fenster
// wie im Original - und ohne SDL-Fenster kommt kein Tastenereignis an:
// "Press ESC to Exit" (Repeat : VWait : Until KeyHit(1)) oder WaitKey hingen
// ewig. Solange kein Fenster offen ist, holen die Tastenabfragen deshalb die
// Tastenereignisse der Konsole ab und fuehren sie in denselben Zustand wie
// die SDL-Ereignisse. Scancode und Erweitert-Bit ergeben den Blitz-Code wie
// im WM_KEYDOWN des Originals; eine gehaltene Taste meldet die Konsole
// wiederholt, das zaehlt wie dort nicht als neuer Druck. Nur die
// Tastenabfragen lesen hier: Text, der vorab fuer Input$ getippt wird,
// bleibt in der Konsole stehen.
inline void bb_console_keys_() {
#ifdef _WIN32
  if (bb_window_) return;
  const HANDLE h = GetStdHandle(STD_INPUT_HANDLE);
  DWORD mode = 0, n = 0;
  if (!GetConsoleMode(h, &mode)) return;
  while (GetNumberOfConsoleInputEvents(h, &n) && n) {
    INPUT_RECORD rec[32];
    DWORD got = 0;
    if (!ReadConsoleInputW(h, rec, 32, &got) || !got) break;
    for (DWORD i = 0; i < got; ++i) {
      if (rec[i].EventType != KEY_EVENT) continue;
      const KEY_EVENT_RECORD &k = rec[i].Event.KeyEvent;
      const int dik = (k.wVirtualScanCode & 0x7f) |
                      ((k.dwControlKeyState & ENHANCED_KEY) ? 0x80 : 0);
      const int sc = (int)bb_blitz_to_sdl_[(size_t)dik];
      if (sc <= 0) continue;
      if (!k.bKeyDown) { bb_sdl_key_down_[sc] = false; continue; }
      if (bb_sdl_key_down_[sc]) continue;
      bb_sdl_key_down_[sc] = true;
      ++bb_sdl_key_hit_raw_[sc];
      const int next = (bb_key_queue_tail_ + 1) % BB_KEY_QUEUE_CAP;
      if (next != bb_key_queue_head_) {
        bb_key_queue_buf_[bb_key_queue_tail_] = (SDL_Scancode)sc;
        bb_key_queue_tail_ = next;
      }
    }
  }
#endif
}

// Ereignisse fuer die Tastenabfragen: Konsole, dann SDL.
inline void bb_keys_pump_() {
  bb_console_keys_();
  if (bb_sdl_initialized_) bb_PollEvents();
}

// ---- Keyboard API ----

// Returns non-zero if the key (Blitz3D code) is currently held down.
// Pumps SDL events first if SDL is running (keeps state fresh in game loops).
int bb_KeyDown(int code) {
  bb_keys_pump_();
  if (code < 1 || code > 255) return 0;
  int sc = (int)bb_blitz_to_sdl_[(size_t)code];
  if (sc <= 0) return 0;
  return bb_sdl_key_down_[sc] ? 1 : 0;
}

// Wie oft die Taste seit dem letzten KeyHit fuer sie gedrueckt wurde
// (gxDevice::keyHit). Bis BUG-206 nur 0 oder 1: dreimal A zwischen zwei
// Abfragen ergab 1, im Original 3.
int bb_KeyHit(int code) {
  bb_keys_pump_();
  if (code < 1 || code > 255) return 0;
  int sc = (int)bb_blitz_to_sdl_[(size_t)code];
  if (sc <= 0) return 0;
  const int n = bb_sdl_key_hit_raw_[sc];
  bb_sdl_key_hit_raw_[sc] = 0;
  return n;
}

// Naechste Taste aus der Warteschlange, 0 wenn keine ansteht - GetKey wartet
// nicht (gxDevice::getKey in bbinput.cpp, gemessen: 100 Aufrufe ohne Eingabe
// kehren sofort mit 0 zurueck). Bis BUG-204 wartete es auf eine Taste, und
// jede Spielschleife mit "key=GetKey()" stand in jedem Bild still.
int bb_GetKey() {
  bb_sdl_ensure_();
  bb_keys_pump_();
  return bb_key_queue_pop_ascii_(nullptr);   // Zeichen, nicht Tastencode (BUG-205)
}

// Wie gxDevice::flush: erst die anstehenden Ereignisse abholen, dann Treffer
// und Warteschlange leeren. Eine gehaltene Taste bleibt gehalten - bis
// BUG-206 meldete KeyDown nach FlushKeys 0, obwohl die Taste noch unten war,
// und weil die Ereignisse verworfen wurden, ging auch das Loslassen verloren.
void bb_FlushKeys() {
  bb_keys_pump_();
  for (int i = 0; i < 512; ++i) bb_sdl_key_hit_raw_[i] = 0;
  bb_key_queue_head_ = bb_key_queue_tail_ = 0;
}

// ---- Mouse API ----

// Current cursor position (pixels, relative to window top-left).
int bb_MouseX() {
  if (bb_sdl_initialized_) bb_PollEvents();
  // Als gelesen gilt, was das Programm bekommt; der abgeschnittene Bruchteil
  // bleibt ungelesen und wandert bei MoveMouse mit (BUG-165) - im skalierten
  // Vollbild ist ein Bildschirmpixel nur ein Bruchteil eines Spielpixels.
  bb_mouse_read_x_ = std::floor(bb_mouse_x_);
  bb_mouse_seen_x_ = true;
  return (int)bb_mouse_read_x_;
}
int bb_MouseY() {
  if (bb_sdl_initialized_) bb_PollEvents();
  // Als gelesen gilt, was das Programm bekommt; der abgeschnittene Bruchteil
  // bleibt ungelesen und wandert bei MoveMouse mit (BUG-165) - im skalierten
  // Vollbild ist ein Bildschirmpixel nur ein Bruchteil eines Spielpixels.
  bb_mouse_read_y_ = std::floor(bb_mouse_y_);
  bb_mouse_seen_y_ = true;
  return (int)bb_mouse_read_y_;
}

// Scroll-wheel accumulator (ticks; positive = scroll up).
int bb_MouseZ() {
  if (bb_sdl_initialized_) bb_PollEvents();
  return (int)bb_mouse_z_;
}

// Wie bbinput.cpp: die Geschwindigkeit ist der Abstand der Position zum
// letzten Aufruf bzw. zum letzten MoveMouse, nicht die Summe der
// Bewegungsereignisse. Sonst zaehlte der Sprung von MoveMouse selbst als
// Bewegung (BUG-159). Ausgangspunkt: bb_mouse_speed_x_/y_ in bb_sdl.h.
int bb_MouseXSpeed() {
  const int x = bb_MouseX();
  const int dx = x - bb_mouse_speed_x_;
  bb_mouse_speed_x_ = x;
  return dx;
}
int bb_MouseYSpeed() {
  const int y = bb_MouseY();
  const int dy = y - bb_mouse_speed_y_;
  bb_mouse_speed_y_ = y;
  return dy;
}
int bb_MouseZSpeed() {
  if (bb_sdl_initialized_) bb_PollEvents();
  int v = (int)bb_mouse_zrel_;
  bb_mouse_zrel_ = 0.0f;
  return v;
}

// Returns non-zero while button is held (1=left, 2=right, 3=middle).
int bb_MouseDown(int btn) {
  if (bb_sdl_initialized_) bb_PollEvents();
  if (btn < 1 || btn > 3) return 0;
  return bb_mouse_down_[btn] ? 1 : 0;
}

// Wie oft die Taste seit dem letzten MouseHit fuer sie geklickt wurde
// (gxDevice::keyHit, BUG-206).
int bb_MouseHit(int btn) {
  if (bb_sdl_initialized_) bb_PollEvents();
  if (btn < 1 || btn > 3) return 0;
  const int n = bb_mouse_hit_[btn];
  bb_mouse_hit_[btn] = 0;
  return n;
}

// Blocks until any mouse button is pressed; returns button number (1/2/3).
int bb_WaitMouse() {
  bb_sdl_ensure_();
  if (!bb_sdl_initialized_) return 1;
  bb_PollEvents();
  while (bb_mouse_queue_head_ == bb_mouse_queue_tail_) {
    SDL_Event ev;
    if (bb_plugin_frame_hook_ || bb_debugged_()) {
      // Mit Plugin-Takt (PLUGINS.md) oder Debugger nicht unbegrenzt schlafen
      bb_plugin_tick_();
      if (SDL_WaitEventTimeout(&ev, 20)) bb_sdl_process_event_(ev);
      continue;
    }
    if (!SDL_WaitEvent(&ev)) break;
    bb_sdl_process_event_(ev);
  }
  if (bb_mouse_queue_head_ == bb_mouse_queue_tail_) return 1;
  int btn = bb_mouse_queue_buf_[bb_mouse_queue_head_];
  bb_mouse_queue_head_ = (bb_mouse_queue_head_ + 1) % BB_MOUSE_QUEUE_CAP;
  return btn;
}

// Naechste Maustaste aus der Warteschlange, 0 wenn keine ansteht. Wie GetKey
// wartet GetMouse nicht (gxDevice::getKey); bis BUG-204 war es WaitMouse.
int bb_GetMouse() {
  bb_sdl_ensure_();
  if (!bb_sdl_initialized_) return 0;
  bb_PollEvents();
  if (bb_mouse_queue_head_ == bb_mouse_queue_tail_) return 0;
  int btn = bb_mouse_queue_buf_[bb_mouse_queue_head_];
  bb_mouse_queue_head_ = (bb_mouse_queue_head_ + 1) % BB_MOUSE_QUEUE_CAP;
  return btn;
}

// Wie gxDevice::flush: anstehende Ereignisse abholen, dann Treffer und
// Warteschlange leeren. Gehaltene Tasten bleiben gehalten, Lage und Rad
// bleiben, wie sie sind (BUG-165, BUG-206) - bbMouseZSpeed misst im Original
// den Abstand zum letzten Aufruf, FlushMouse beruehrt ihn nicht.
void bb_FlushMouse() {
  if (bb_sdl_initialized_) bb_PollEvents();
  for (int i = 0; i < 4; ++i) bb_mouse_hit_[i] = 0;
  bb_mouse_queue_head_ = bb_mouse_queue_tail_ = 0;
}

// HidePointer hat den Zeiger versteckt (ShowPointer zeigt ihn wieder).
inline bool bb_pointer_hidden_ = false;

// Setzt die Maus auf (x, y) in Spielkoordinaten. Wie im Original gilt die neue
// Position sofort und ist zugleich Ausgangspunkt fuer MouseXSpeed/YSpeed. Im
// skalierten Vollbild wird in Fensterkoordinaten umgerechnet (BUG-159).
void bb_MoveMouse(int x, int y) {
  bb_sdl_ensure_();
  if (!bb_sdl_initialized_) return;
  bb_PollEvents();   // aeltere Bewegungen duerfen die neue Lage nicht ueberschreiben
  // Was sich seit dem letzten Lesen bewegt hat, gilt ab der neuen Lage weiter
  // (BUG-165): "MouseXSpeed ... RenderWorld : MoveMouse Mitte : Flip" verlor
  // sonst jede Bewegung, die waehrend RenderWorld/Flip eintraf. Nur was seit
  // dem letzten Lesen bzw. dem letzten MoveMouse dazukam: ungelesen
  // Uebertragenes zaehlt kein zweites Mal (BUG-232).
  const float ux = bb_mouse_x_ - bb_mouse_read_x_ - (bb_mouse_seen_x_ ? 0.0f : bb_mouse_off_x_);
  const float uy = bb_mouse_y_ - bb_mouse_read_y_ - (bb_mouse_seen_y_ ? 0.0f : bb_mouse_off_y_);
  bb_mouse_seen_x_ = bb_mouse_seen_y_ = false;
  bb_mouse_off_x_ = ux;
  bb_mouse_off_y_ = uy;
  bb_mouse_x_ = (float)x + ux;
  bb_mouse_y_ = (float)y + uy;
  bb_mouse_read_x_ = (float)x;
  bb_mouse_read_y_ = (float)y;
  bb_mouse_speed_x_ = x;
  bb_mouse_speed_y_ = y;
  // Ohne Eingabefokus bleibt der echte Zeiger, wo er ist - bewusst anders als
  // das Original, das im Fenstermodus 2 weiterlaeuft und SetCursorPos auch
  // dann ruft: ein Spiel, das die Maus je Bild zur Mitte holt, fing sonst den
  // Zeiger des ganzen Rechners, sobald man in ein anderes Fenster wechselt
  // (2026-09-27). Das Programm merkt davon nichts: MouseX/Y und der
  // Ausgangspunkt fuer MouseXSpeed sind oben schon gesetzt.
  if (bb_window_) {
    if (SDL_GetWindowFlags(bb_window_) & SDL_WINDOW_INPUT_FOCUS) {
      SDL_WarpMouseInWindow(bb_window_, bb_present_to_window_x_((float)x),
                                        bb_present_to_window_y_((float)y));
      // Versteckter Zeiger, der je Bild zurueckgeholt wird: Mausblick. Der
      // Zeiger bleibt dann im Fenster, bis ShowPointer oder ein Wechsel in
      // ein anderes Fenster ihn freigibt - sonst entwischt er bei einer
      // schnellen Bewegung, und ein Klick trifft das Fenster dahinter.
      // Blitz3D sperrt ihn im Fenstermodus nicht; auf einem heutigen
      // Desktop macht erst das ein Spiel mit Mausblick spielbar.
      if (bb_pointer_hidden_) {
        SDL_SetWindowMouseGrab(bb_window_, true);
        bb_mouse_look_ = true;   // BUG-237
      }
    }
  } else {
    SDL_WarpMouseGlobal((float)x, (float)y);
  }
  // SDL legt fuer den Warp ein eigenes Bewegungsereignis mit der Zielposition
  // in die Warteschlange. Wurde es erst beim naechsten MouseXSpeed verarbeitet,
  // setzte es die Lage nach den echten Bewegungen wieder auf das Ziel - jede
  // Bewegung zwischen MoveMouse und dem naechsten Abfragen ging verloren. Die
  // uebliche Schleife "MouseXSpeed ... MoveMouse Mitte : Flip" lieferte so
  // immer 0 (blox-n-balls: Paddle unbeweglich, BUG-165). Das Original kennt
  // dieses Echo nicht; also sofort wegwerfen. (Die Lage stimmt auch ohne
  // diese Zeilen, weil das Echo genau die Ziellage meldet - aber es kostete
  // die ungelesene Bewegung, die der Versatz oben traegt.)
  SDL_PumpEvents();
  SDL_FlushEvent(SDL_EVENT_MOUSE_MOTION);
}

// Der sichtbare Zeiger gibt die Lage vor, MouseXSpeed beginnt dort bei 0.
inline void bb_mouse_adopt_() {
  // Den sichtbaren Zeiger als Lage uebernehmen und den Versatz von MoveMouse
  // (BUG-165) verwerfen. Bei verstecktem Zeiger liest SDL die Maus relativ;
  // schnelle Bewegungen liessen den Versatz auf Hunderte Pixel wachsen, und
  // nach ShowPointer lag MouseX/Y so weit neben dem Zeiger - im Vollbild war
  // ein Menue nach dem Spiel nicht mehr zu bedienen (BUG-232).
  SDL_PumpEvents();
  SDL_FlushEvent(SDL_EVENT_MOUSE_MOTION);
  float wx = 0.0f, wy = 0.0f;
  SDL_GetMouseState(&wx, &wy);
  bb_mouse_off_x_ = bb_mouse_off_y_ = 0.0f;
  bb_mouse_seen_x_ = bb_mouse_seen_y_ = true;
  bb_mouse_x_ = bb_present_to_game_x_(wx);
  bb_mouse_y_ = bb_present_to_game_y_(wy);
  bb_mouse_read_x_ = std::floor(bb_mouse_x_);
  bb_mouse_read_y_ = std::floor(bb_mouse_y_);
  bb_mouse_speed_x_ = (int)bb_mouse_read_x_;
  bb_mouse_speed_y_ = (int)bb_mouse_read_y_;
}

// ---- ShowPointer / HidePointer (BUG-124) ----
//
// Blendet den Zeiger ueber dem Fenster aus bzw. ein. Das ist mehr als Kosmetik:
// ein Blitz-Spiel mit Mausblick versteckt den Zeiger und holt ihn je Bild mit
// MoveMouse zur Mitte. Bei hoher Bildrate verschluckt das Zuruecksetzen fast
// jede Bewegung - gemessen in Friendly Fire bei ~2000 Bildern/s: rund 2 % kamen
// an (2026-09-27). SDL3 erkennt genau dieses Muster (versteckter Zeiger, Warps
// zur Fenstermitte) und liest die Maus dann relativ und roh, ohne den Zeiger
// wirklich zu bewegen (SDL_HINT_MOUSE_EMULATE_WARP_WITH_RELATIVE, Vorgabe an).
// MouseX/MouseY und MouseXSpeed bleiben dabei, was sie waren; verliert das
// Fenster den Fokus, gibt SDL den Zeiger frei.
void bb_HidePointer() {
  bb_sdl_ensure_();
  if (!bb_sdl_initialized_) return;
  SDL_HideCursor();
  bb_pointer_hidden_ = true;
}
void bb_ShowPointer() {
  bb_sdl_ensure_();
  if (!bb_sdl_initialized_) return;
  SDL_ShowCursor();
  bb_pointer_hidden_ = false;
  bb_mouse_look_ = false;   // BUG-237: sichtbarer Zeiger laeuft richtig
  if (!bb_window_) return;
  SDL_SetWindowMouseGrab(bb_window_, false);
  bb_mouse_adopt_();
}

// ---- Angehalten im Debugger (DEBUGGER.md, DB4) ----
//
// Das Programm steht, sein Fenster nicht: es laesst sich verschieben und
// schliessen, der Ton schweigt, ein versteckter oder gefangener Zeiger ist
// frei. Tasten und Maus gehen waehrenddessen verloren, und das Programm findet
// sie danach losgelassen vor, wie beim Anhalten ohne Fokus.
inline bool bb_halt_window_(bb_halt_ when) {
  if (!bb_sdl_initialized_) return true;
  if (when == bb_halt_::Front) {
    // Selbst nach vorn darf das Programm hier nicht, das erlaubt Windows nur dem
    // vordersten. Die IDE gibt den Fokus ab, und den bekommt das naechste Fenster
    // im Stapel: ohne das hier eines, das man im Halt angeklickt hat
#ifdef _WIN32
    const HWND own = static_cast<HWND>(bb_window_hwnd_()), ide = GetForegroundWindow();
    if (own && ide && ide != own && IsWindowVisible(own) && !IsIconic(own))
      SetWindowPos(own, ide, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
#endif
    return true;
  }
  if (when != bb_halt_::Wait) {
    const bool begin = when == bb_halt_::Begin;
    if (bb_audio_pause_hook_) bb_audio_pause_hook_(begin);
    if (bb_pointer_hidden_) {
      if (begin) SDL_ShowCursor(); else SDL_HideCursor();
    }
    // Den Zeiger faengt das naechste MoveMouse wieder ein
    if (begin && bb_window_) SDL_SetWindowMouseGrab(bb_window_, false);
    if (!begin) {
      if (!bb_pointer_hidden_ && bb_window_) bb_mouse_adopt_();
      bb_FlushJoy();
      SDL_FlushEvent(SDL_EVENT_MOUSE_MOTION);
      bb_input_reset_();
    }
    return true;
  }
  SDL_Event ev;
  while (SDL_PollEvent(&ev)) {
    switch (ev.type) {
      case SDL_EVENT_QUIT: return false;   // ohne Rueckfrage: das Programm kann nicht antworten
      case SDL_EVENT_WINDOW_FOCUS_GAINED:
      case SDL_EVENT_WINDOW_FOCUS_LOST:
      case SDL_EVENT_KEY_DOWN:
      case SDL_EVENT_KEY_UP:
      case SDL_EVENT_MOUSE_MOTION:
      case SDL_EVENT_MOUSE_BUTTON_DOWN:
      case SDL_EVENT_MOUSE_BUTTON_UP:
      case SDL_EVENT_MOUSE_WHEEL: break;
      default: bb_sdl_process_event_(ev);
    }
  }
  // Was ohne Flip gezeichnet wurde, erscheint auch beim Einzelschritt
  if (bb_front_show_hook_) bb_front_show_hook_();
  return true;
}
inline const bool bb_halt_reg_ = (bb_halt_hook_ = bb_halt_window_, true);

// ---- Joystick API ----
//
// Nach bbinput.cpp und gxinput.cpp des Originals (BUG-195). Ports 0-basiert,
// Knoepfe 1-basiert. Ein Port ohne Geraet liefert ueberall 0.
//
// Achsen liest das Original bei jeder Abfrage per DirectInput in
// axis_states[0..8]: X, Y, Z, Schieber 0 (U), Schieber 1 (V), Rx (Pitch),
// Ry (Yaw), Rz (Roll), POV (Hat in Grad, Mitte -1). Jeder Wert ist
// (roh - min) / Bereich * 2 - 1; eine Achse, die das Geraet nicht hat,
// steht auf 0 im Bereich 0..65535 und meldet damit -1 (am Original mit
// einem Xbox-360-Pad gemessen: U = V = -1, Roll = -180, 2026-10-04).
//
// Einen Xbox-Controller meldet DirectInput so: linker Stick X/Y, beide
// Trigger zusammen auf Z, rechter Stick Rx/Ry. Ein Geraet, das SDL als
// Gamepad kennt, wird ueber die Gamepad-Schnittstelle in genau diese
// Belegung uebersetzt; jedes andere liefert seine Achsen in SDL-Reihenfolge,
// die unter Windows der DirectInput-Reihenfolge X, Y, Z, Rx, Ry, Rz,
// Schieber folgt.

// DirectInput-Rohwert 0..65535 in -1..1 wie gxinput.cpp.
static inline float bb_joy_norm_(int raw) {
  if (raw < 0) raw = 0;
  if (raw > 65535) raw = 65535;
  return raw / 65535.0f * 2 - 1;
}

static inline bb_JoyPort_* bb_joy_dev_(int port) {
  if (bb_sdl_initialized_) bb_PollEvents();
  if (port < 0 || port >= BB_JOY_MAX_PORTS || !bb_joy_[port].handle) return nullptr;
  return &bb_joy_[port];
}

// axis_states[k] des Originals fuer ein angeschlossenes Geraet.
static inline float bb_joy_axis_(const bb_JoyPort_& j, int k) {
  if (j.pad) {
    SDL_Gamepad* g = j.pad;
    // Sticks: Ruhe 0 wird zur DirectInput-Mitte 32767 (-1.5e-5 wie gemessen).
    auto stick = [&](SDL_GamepadAxis a) {
      return bb_joy_norm_(SDL_GetGamepadAxis(g, a) + 32767);
    };
    switch (k) {
      case 0: return stick(SDL_GAMEPAD_AXIS_LEFTX);
      case 1: return stick(SDL_GAMEPAD_AXIS_LEFTY);
      case 2: return bb_joy_norm_(32767 + SDL_GetGamepadAxis(g, SDL_GAMEPAD_AXIS_LEFT_TRIGGER)
                                        - SDL_GetGamepadAxis(g, SDL_GAMEPAD_AXIS_RIGHT_TRIGGER));
      case 5: return stick(SDL_GAMEPAD_AXIS_RIGHTX);
      case 6: return stick(SDL_GAMEPAD_AXIS_RIGHTY);
      case 8: {
        const bool u = SDL_GetGamepadButton(g, SDL_GAMEPAD_BUTTON_DPAD_UP);
        const bool d = SDL_GetGamepadButton(g, SDL_GAMEPAD_BUTTON_DPAD_DOWN);
        const bool l = SDL_GetGamepadButton(g, SDL_GAMEPAD_BUTTON_DPAD_LEFT);
        const bool r = SDL_GetGamepadButton(g, SDL_GAMEPAD_BUTTON_DPAD_RIGHT);
        return static_cast<float>(bb_sdl_hat_to_blitz_(static_cast<Uint8>(
            (u ? SDL_HAT_UP : 0) | (d ? SDL_HAT_DOWN : 0) |
            (l ? SDL_HAT_LEFT : 0) | (r ? SDL_HAT_RIGHT : 0))));
      }
      default: return -1.0f;   // Schieber und Rz hat ein Xbox-Pad nicht
    }
  }
  if (k == 8)
    return SDL_GetNumJoystickHats(j.handle) > 0
        ? static_cast<float>(bb_sdl_hat_to_blitz_(SDL_GetJoystickHat(j.handle, 0)))
        : -1.0f;
  // SDL-Achse i -> axis_states-Platz: X, Y, Z, Rx, Ry, Rz, Schieber 0, 1.
  static const int from_sdl[8] = { 0, 1, 2, 5, 6, 7, 3, 4 };
  const int n = SDL_GetNumJoystickAxes(j.handle);
  for (int i = 0; i < n && i < 8; ++i)
    if (from_sdl[i] == k)
      return bb_joy_norm_(SDL_GetJoystickAxis(j.handle, i) + 32768);
  return -1.0f;
}

static inline float bb_joy_state_(int port, int k) {
  const bb_JoyPort_* j = bb_joy_dev_(port);
  return j ? bb_joy_axis_(*j, k) : 0.0f;
}

// 1 = Gamepad, 2 = anderer Joystick, wie DIDEVTYPEJOYSTICK_GAMEPAD im
// Original (gemessen: Xbox-360-Pad = 1).
int bb_JoyType(int port) {
  const bb_JoyPort_* j = bb_joy_dev_(port);
  return j ? (j->pad ? 1 : 2) : 0;
}

float bb_JoyX(int port) { return bb_joy_state_(port, 0); }
float bb_JoyY(int port) { return bb_joy_state_(port, 1); }
float bb_JoyZ(int port) { return bb_joy_state_(port, 2); }
float bb_JoyU(int port) { return bb_joy_state_(port, 3); }
float bb_JoyV(int port) { return bb_joy_state_(port, 4); }
float bb_JoyPitch(int port) { return bb_joy_state_(port, 5) * 180; }
float bb_JoyYaw(int port)   { return bb_joy_state_(port, 6) * 180; }
float bb_JoyRoll(int port)  { return bb_joy_state_(port, 7) * 180; }
int   bb_JoyHat(int port)   { return static_cast<int>(bb_joy_state_(port, 8)); }

// JoyXDir bis JoyVDir: -1, 0 oder 1 mit der Schwelle 1/3 (JLT/JHT).
static inline int bb_joy_dir_(int port, int k) {
  const bb_JoyPort_* j = bb_joy_dev_(port);
  if (!j) return 0;
  const float t = bb_joy_axis_(*j, k);
  const float JLT = -1.0f / 3.0f, JHT = 1.0f / 3.0f;
  return t < JLT ? -1 : (t > JHT ? 1 : 0);
}
int bb_JoyXDir(int port) { return bb_joy_dir_(port, 0); }
int bb_JoyYDir(int port) { return bb_joy_dir_(port, 1); }
int bb_JoyZDir(int port) { return bb_joy_dir_(port, 2); }
int bb_JoyUDir(int port) { return bb_joy_dir_(port, 3); }
int bb_JoyVDir(int port) { return bb_joy_dir_(port, 4); }

// Button zuerst, Port optional - im Original `JoyDown ( button[,port] )`.
// Bei uns standen beide vertauscht (BUG-44).
int bb_JoyDown(int btn, int port) {
  const bb_JoyPort_* j = bb_joy_dev_(port);
  if (!j || btn < 1 || btn > BB_JOY_MAX_BUTTONS) return 0;
  return j->btn_down[btn - 1] ? 1 : 0;
}

// Anzahl der Druecke seit dem letzten Aufruf (gxDevice::keyHit).
int bb_JoyHit(int btn, int port) {
  bb_JoyPort_* j = bb_joy_dev_(port);
  if (!j || btn < 1 || btn > BB_JOY_MAX_BUTTONS) return 0;
  const int n = j->btn_hit[btn - 1];
  j->btn_hit[btn - 1] = 0;
  return n;
}

// Naechster Knopf aus der Warteschlange, sonst 0 - wartet nicht.
int bb_GetJoy(int port) {
  bb_JoyPort_* j = bb_joy_dev_(port);
  if (!j || j->btn_q_head == j->btn_q_tail) return 0;
  const int btn = j->btn_queue[j->btn_q_head];
  j->btn_q_head = (j->btn_q_head + 1) % BB_JOY_BTN_QUEUE_CAP;
  return btn;
}

// Wartet auf einen Knopf; ein Port ohne Geraet liefert sofort 0.
int bb_WaitJoy(int port) {
  bb_sdl_ensure_();
  if (!bb_sdl_initialized_ || !bb_joy_dev_(port)) return 0;
  for (;;) {
    if (int btn = bb_GetJoy(port)) return btn;
    if (!bb_joy_[port].handle) return 0;   // abgezogen
    bb_plugin_tick_();   // Hook `frame` der Plugins (PLUGINS.md)
    SDL_Delay(20);
  }
}

// MouseWait und JoyWait sind im Original dieselben Funktionen wie
// WaitMouse und WaitJoy.
int bb_MouseWait() { return bb_WaitMouse(); }
int bb_JoyWait(int port) { return bb_WaitJoy(port); }

// DirectInput gibt es hier nicht; SDL liest Tastatur, Maus und Joystick
// immer. Der Schalter wird nur gemerkt, damit ein Programm, das ihn setzt
// und wieder abfragt, seinen Wert zurueckbekommt. Vorgabe aus wie
// use_di(false) in gxruntime.cpp, am Original gemessen (2026-10-04).
inline bool bb_direct_input_ = false;
void bb_EnableDirectInput(int enable) { bb_direct_input_ = (enable != 0); }
int  bb_DirectInputEnabled() { return bb_direct_input_ ? 1 : 0; }

// Ohne Port: im Original ist `FlushJoy` parameterlos und raeumt damit jeden
// Port ab (BUG-44). Wie gxDevice::flush leert es Treffer und Warteschlange;
// gehaltene Knoepfe bleiben gehalten.
void bb_FlushJoy() {
  if (bb_sdl_initialized_) bb_PollEvents();
  for (int p = 0; p < BB_JOY_MAX_PORTS; ++p) {
    bb_JoyPort_ &jp = bb_joy_[p];
    for (int i = 0; i < BB_JOY_MAX_BUTTONS; ++i) jp.btn_hit[i] = 0;
    jp.btn_q_head = jp.btn_q_tail = 0;
  }
}

#endif // BLITZNEXT_BB_INPUT_H
