#ifndef BLITZNEXT_BB_GRAPHICS2D_H
#define BLITZNEXT_BB_GRAPHICS2D_H

#include <iostream>
#include <cmath>
#include <vector>
#include "bb_sdl.h"     // bb_window_, bb_renderer_, bb_sdl_ensure_(), bb_sdl_initialized_
#include "bb_system.h"  // bb_app_title_
#include "bb_string.h"  // bbString
#include "bb_path.h"    // Dateinamen ANSI <-> Pfad/UTF-8 (BUG-202)

// Programm-Icon (blitzcc -icon datei.png/.ico, ide/PLAN.md P9): nach dem Oeffnen
// des Fensters gesetzt. Die Umsetzung braucht stb_image und steht deshalb in
// bb_image.h; ohne -icon tut der Aufruf nichts.
inline void bb_apply_app_icon_(SDL_Window *window);

// ---- AppTitle integration ----
//
// Called by bb_AppTitle() (bb_system.h) whenever the program sets a new title.
// Updates the live window title when a window is already open.

inline void bb_update_window_title_(const char* title) {
  if (bb_window_) SDL_SetWindowTitle(bb_window_, bb_utf8_(title).c_str());   // BUG-203
}

// Register at startup — inline bool trick (same pattern as bb_audio_update_hook_).
inline const bool bb_title_hook_reg_ =
    (bb_title_update_hook_ = bb_update_window_title_, true);

// ---- Stored display parameters ----
//
// Populated by bb_Graphics().  Returned by the query functions below even when
// the window could not be created (e.g. headless machine / no display), so
// programs that call GraphicsWidth() after Graphics() always get a sane value.

inline int bb_gfx_width_  = 0;
inline int bb_gfx_height_ = 0;
inline int bb_gfx_depth_  = 32;
inline int bb_gfx_rate_   = 0;

// Ob das aktuelle Fenster ein Vollbild ist (BUG-178, BUG-159).
inline bool bb_gfx_fullscreen_ = false;

// Zuletzt an SDL uebergebenes Swap-Intervall; -1 = unbekannt. Jedes neue
// Fenster faengt wieder bei -1 an, sonst bliebe ein neuer Renderer ohne vsync,
// weil der gemerkte Wert schon passt.
inline int bb_vsync_mode_ = -1;

// ---- Graphics-Modi (BUG-208) ----
//
// Wie bbGraphics und bbGraphics3D (bbgraphics.cpp):
//   0 = Vollbild, im Debug-Build (blitzcc -d, "Debug enabled" in der IDE)
//       ein Fenster
//   1 = Vollbild
//   2 = Fenster in Spielgroesse
//   3 = Fenster zum Ziehen; das Bild wird ohne Rand auf die Fenstergroesse
//       gestreckt. Es beginnt so gross wie das Fenster davor - im Original
//       zuerst das Textfenster mit 400x300 (gemessen 2026-10-27).
//   5 = Fenster zum Ziehen, doppelt so gross, Bild mit Rand skaliert
//       (BLTZNXT; im Original nicht belegt)
//   6 = wie 2, 7 = wie 3, beide halten an, solange das Fenster keinen Fokus
//       hat - wie das Vollbild
//   sonst Laufzeitfehler "Illegal Graphics mode"
// Das Vollbild liegt bei uns in Desktop-Aufloesung, das Bild wird mit Rand
// darauf skaliert (BUG-159); Flip wartet dort auf den Bildaufbau (BUG-178).
// Bis BUG-208 war 0 immer ein Fenster und 6 ein Vollbild mit VSync - das ist
// das Vollbild jetzt ohnehin.
//
// BLTZNXT_WINDOWED=1 in der Umgebung haelt jedes Programm im Fenster und
// ohne Anhalten (0 und 1 wie 2, 6 wie 2, 7 wie 3) - fuer die Testsuite und
// fuer Vergleichslaeufe, die das Programm im Hintergrund laufen lassen.
//
// Eine Debug-Sitzung laeuft aus demselben Grund im Fenster und ohne Anhalten
// (DEBUGGER.md, Frage 8): ein angehaltenes Vollbild verdeckte die IDE, und
// ein Einzelschritt aus der IDE wartete sonst auf den Fokus. Die IDE kann das
// Vollbild erlauben.
//
// Ob mit -d gebaut wurde, steht als Wert in bb_debug_build_, nicht als
// Schalter in der Laufzeit: die fertig uebersetzte Laufzeit (SPEED.md) dient
// beiden Bauarten. Das erzeugte main() setzt ihn aus BB_DEBUG, das blitzcc
// nur dem Programm mitgibt.
// (BB_DEBUG und bb_debug_build_ stehen in bb_api.h)

struct bb_GfxKind_ {
  bool full = false;      // Vollbild
  bool stretch = false;   // 3/7: gestreckt, Fenster zum Ziehen
  bool x2 = false;        // 5: doppelt, Fenster zum Ziehen
  bool suspend = false;   // ohne Fokus anhalten
};

inline bool bb_gfx_windowed_env_() {
  const char *e = std::getenv("BLTZNXT_WINDOWED");
  return e && *e && *e != '0';
}

inline bb_GfxKind_ bb_gfx_mode_(int mode, bool three_d) {
  bb_GfxKind_ m;
  switch (mode) {
    case 0: m.full = !bb_debug_build_; break;   // Graphics3D: und Windowed3D(), bei uns immer 1
    case 1: m.full = true; break;
    case 2: break;
    case 3: m.stretch = true; break;
    case 5: m.x2 = true; break;
    case 6: m.suspend = true; break;
    case 7: m.stretch = m.suspend = true; break;
    default:
      bb_RuntimeError(three_d ? "Illegal Graphics3D mode" : "Illegal Graphics mode");
  }
  if (m.full) m.suspend = true;
  if (bb_gfx_windowed_env_()) m.full = m.suspend = false;
  if (bb_debugged_()) {
    m.suspend = false;
    if (!bb_debugger_->fullscreen) m.full = false;
  }
  return m;
}

// Innengroesse des letzten Fensters: damit beginnt ein Fenster der Modi 3
// und 7. Ohne Fenster davor die des Textfensters im Original.
inline int bb_gfx_last_w_ = 400, bb_gfx_last_h_ = 300;

// Altes Fenster schliessen; seine Groesse merken (Modus 3/7).
inline void bb_gfx_close_window_() {
  // Ein Vollbild zaehlt nicht: danach stellt das Original das Fenster davor
  // wieder her.
  if (bb_window_ && !(SDL_GetWindowFlags(bb_window_) & SDL_WINDOW_FULLSCREEN)) {
    int w = 0, h = 0;
    SDL_GetWindowSize(bb_window_, &w, &h);
    if (w > 0 && h > 0) { bb_gfx_last_w_ = w; bb_gfx_last_h_ = h; }
  }
  // Shader-Programme gehoeren zum alten Kontext; ohne das blieb nach einem
  // zweiten Graphics3D die 3D-Welt unsichtbar (BUG-230).
  if (bb_gl_ctx_ && bb_gl_ctx_lost_hook_) bb_gl_ctx_lost_hook_();
  bb_text_cache_drop_();   // BUG-238: die Texturen gehen mit dem Renderer
  if (bb_renderer_) { SDL_DestroyRenderer(bb_renderer_); bb_renderer_ = nullptr; bb_screen_tex_ = nullptr; }
  if (bb_gl_ctx_)   { SDL_GL_DestroyContext(bb_gl_ctx_); bb_gl_ctx_   = nullptr; }
  bb_gl_active_ = false;
  if (bb_window_)   { SDL_DestroyWindow(bb_window_);     bb_window_   = nullptr; }
  bb_auto_suspend_ = false;
  bb_suspended_    = false;
}

// Fenstergroesse und -art fuer einen Modus.
inline void bb_gfx_window_size_(const bb_GfxKind_ &m, int w, int h, int &ww, int &wh,
                                SDL_WindowFlags &flags) {
  ww = w; wh = h;
  if (m.full)    { ww = wh = 0; flags |= SDL_WINDOW_FULLSCREEN; }
  if (m.x2)      { ww = w * 2; wh = h * 2; flags |= SDL_WINDOW_RESIZABLE; }
  if (m.stretch) { ww = bb_gfx_last_w_; wh = bb_gfx_last_h_; flags |= SDL_WINDOW_RESIZABLE; }
}

// ---- Graphics() ----
//
// Opens an SDL3 window and hardware renderer.
//
//  width, height : desired framebuffer size in pixels (logical resolution)
//  depth         : colour depth in bits (stored for API parity; SDL3 is always 32-bit)
//  mode          : siehe oben
//
// If SDL cannot be initialized (headless), the parameters are stored and the
// function returns quietly — all query functions still return the stored values.

// Setzt den Zeichenzustand zurueck wie graphics() in bbruntime/bbgraphics.cpp:
// Color weiss, ClsColor schwarz, Standardschrift, der Puffer des Modus
// (Graphics3D: BackBuffer, Graphics und EndGraphics: FrontBuffer), dazu
// Origin und Viewport ueber bbSetBuffer (BUG-131). Definiert weiter unten,
// wo Farben und Schriften stehen.
inline void bb_gfx_reset_draw_state_(int buffer);

// Jeder Moduswechsel schliesst im Original eine offene 3D-Szene
// (freeGraphics -> blitz3d_close -> ClearWorld 1,1,1): alle Entities, Brushes
// und Texturen sind danach frei (BUG-120). Die 3D-Schicht haengt ihre
// Freigabe hier ein; Graphics3D oeffnet die Szene.
inline void (*bb_world_close_hook_)() = nullptr;
// Ausserdem gibt freeGraphics im Original alle Images frei, und blitz3d_close
// leert die LoaderMatrix-Tabelle - beides bei jedem Graphics, Graphics3D und
// EndGraphics, auch ohne 3D-Szene (gemessen fuer LoaderMatrix, BUG-140).
inline void (*bb_images_free_hook_)() = nullptr;    // bb_image.h
inline void (*bb_loader_reset_hook_)() = nullptr;   // bb_loader.h
inline bool bb_scene_open_ = false;
inline void bb_close_scene_() {
  if (bb_scene_open_ && bb_world_close_hook_) bb_world_close_hook_();
  bb_scene_open_ = false;
  if (bb_images_free_hook_) bb_images_free_hook_();
  if (bb_loader_reset_hook_) bb_loader_reset_hook_();
}

void bb_Graphics(int width, int height, int depth, int mode) {
  const bb_GfxKind_ m = bb_gfx_mode_(mode, false);   // BUG-208
  bb_console_release_();   // das Grafikfenster ersetzt das Textfenster (bb_sdl.h)
  // Store requested parameters unconditionally so query functions always work.
  bb_gfx_width_  = width;
  bb_gfx_height_ = height;
  // Im Fenster meldet das Original die Farbtiefe des Desktops, 32, gleich
  // was verlangt war; 0 heisst ebenfalls 32 (gemessen 2026-12-14, BUG-254).
  bb_gfx_depth_  = (m.full && depth > 0) ? depth : 32;
  bb_gfx_rate_   = 0;
  bb_gfx_fullscreen_ = m.full;   // BUG-178
  bb_vsync_mode_ = -1;
  bb_close_scene_();
  bb_gfx_reset_draw_state_(2);   // FrontBuffer

  bb_sdl_ensure_();
  if (!bb_sdl_initialized_) return;

  // Tear down any existing window/renderer before creating a new one.
  bb_gfx_close_window_();

  SDL_WindowFlags flags = 0;
  int win_w = 0, win_h = 0;
  bb_gfx_window_size_(m, width, height, win_w, win_h, flags);
  const bool scaled = m.full || m.x2 || m.stretch;

  const std::string title8 = bb_app_title_.empty() ? std::string("BLTZNXT")
                                                  : bb_utf8_(bb_app_title_);   // BUG-203
  const char* title = title8.c_str();

  bb_window_ = SDL_CreateWindow(title, win_w, win_h, flags);
  if (!bb_window_) {
    std::cerr << "[runtime] Graphics: SDL_CreateWindow failed: " << SDL_GetError() << "\n";
    return;
  }
  bb_apply_app_icon_(bb_window_);

  bb_renderer_ = SDL_CreateRenderer(bb_window_, nullptr);
  if (!bb_renderer_) {
    std::cerr << "[runtime] Graphics: SDL_CreateRenderer failed: " << SDL_GetError() << "\n";
    SDL_DestroyWindow(bb_window_);
    bb_window_ = nullptr;
    return;
  }

  // Fullscreen / windowed-scaled: set a logical presentation so all drawing
  // commands use the game's virtual resolution (width × height).  SDL3 scales
  // to fill the physical window and letterboxes if the aspect ratio differs;
  // Modus 3 und 7 strecken ohne Rand wie das Original (BUG-208).
  // GraphicsWidth()/Height() still return width/height so game code sees the
  // expected logical values regardless of the physical window size.
  if (scaled) {
    SDL_SetRenderLogicalPresentation(bb_renderer_, width, height,
                                     m.stretch ? SDL_LOGICAL_PRESENTATION_STRETCH
                                               : SDL_LOGICAL_PRESENTATION_LETTERBOX);
  }
  bb_present_update_(width, height, m.stretch);

  // Der Bildschirm ist eine Zieltextur in Spielgroesse (BUG-221): im Fenster
  // ist die Flaeche des Originals eine einzige, Flip zeigt sie nur und laesst
  // sie stehen. Der Backbuffer des Renderers ist nach jedem Present
  // undefiniert; Programme, die ohne Cls weiterzeichnen, sahen bei uns
  // abwechselnd alte oder leere Bilder. Flip kopiert die Textur ins Fenster
  // (bb_screen_present_). Die logische Darstellung oben gilt nur fuers Fenster.
  bb_screen_tex_ = SDL_CreateTexture(bb_renderer_, SDL_PIXELFORMAT_ARGB8888,
                                     SDL_TEXTUREACCESS_TARGET, width, height);
  if (bb_screen_tex_) {
    SDL_SetTextureBlendMode(bb_screen_tex_, SDL_BLENDMODE_NONE);
    SDL_SetTextureScaleMode(bb_screen_tex_, scaled ? SDL_SCALEMODE_LINEAR : SDL_SCALEMODE_NEAREST);
    SDL_SetRenderTarget(bb_renderer_, bb_screen_tex_);
    SDL_SetRenderDrawColor(bb_renderer_, 0, 0, 0, 255);
    SDL_RenderClear(bb_renderer_);
  }

  // Query the refresh rate from the display the window landed on.
  SDL_DisplayID disp = SDL_GetDisplayForWindow(bb_window_);
  const SDL_DisplayMode* dm = SDL_GetCurrentDisplayMode(disp);
  if (dm && dm->refresh_rate > 0.0f)
    bb_gfx_rate_ = static_cast<int>(dm->refresh_rate);

  bb_auto_suspend_ = m.suspend;
}

// ---- EndGraphics() ----
//
// Destroys the window and renderer.  bbEnd() also tears down SDL, so an
// explicit EndGraphics call is only needed when the program switches back to
// console mode during a session.

void bb_EndGraphics() {
  bb_close_scene_();
  bb_gfx_close_window_();
  // Das Original oeffnet danach wieder sein Textfenster mit 400x300.
  bb_gfx_last_w_ = 400;
  bb_gfx_last_h_ = 300;
  bb_gfx_width_ = bb_gfx_height_ = bb_gfx_depth_ = bb_gfx_rate_ = 0;
  bb_gfx_fullscreen_ = false;
  bb_vsync_mode_ = -1;
  bb_gfx_reset_draw_state_(2);   // FrontBuffer
}

// ---- Query functions ----

int bb_GraphicsWidth()  { return bb_gfx_width_;  }
int bb_GraphicsHeight() { return bb_gfx_height_; }
int bb_GraphicsDepth()  { return bb_gfx_depth_;  }
int bb_GraphicsRate()   { return bb_gfx_rate_;   }

// ---- Video memory stubs ----
//
// SDL3 has no VRAM query API.  Return 512 MB — large enough that real Blitz3D
// programs that check AvailVidMem() before loading assets will always proceed.

int bb_TotalVidMem() { return 512 * 1024 * 1024; }
int bb_AvailVidMem() { return 512 * 1024 * 1024; }

// ---- GraphicsLost, ScanLine, VWait, GraphicsBuffer, BufferDirty (BUG-195) ----
//
// GraphicsLost meldet im Original eine verlorene DirectDraw-Oberflaeche
// (Alt+Tab im Vollbild); das kommt mit OpenGL/SDL nicht vor.
int bb_GraphicsLost() { return 0; }

// Bildwiederholrate der Anzeige, auf der das Fenster liegt.
static inline double bb_display_hz_() {
  if (bb_gfx_rate_ > 0) return bb_gfx_rate_;
  if (bb_window_) {
    const SDL_DisplayMode *dm = SDL_GetCurrentDisplayMode(SDL_GetDisplayForWindow(bb_window_));
    if (dm && dm->refresh_rate > 0) return dm->refresh_rate;
  }
  return 60.0;
}

// ScanLine meldet im Original die Zeile, die der Bildschirm gerade aufbaut.
// Die Hardware verraet das heute nicht mehr; die Zeile wird aus der Zeit
// innerhalb eines Bildes geschaetzt. So enden Warteschleifen wie
// `While ScanLine() < 200 : Wend`, die mit einer festen 0 haengen blieben.
// Wie DirectDraw::GetScanLine zaehlt sie die Zeilen des Monitors, nicht des
// Fensters: am Original 0..1079 auf einem 1080er Bildschirm (2026-10-04).
int bb_ScanLine() {
  const double period = 1e9 / bb_display_hz_();
  const double t = std::fmod(static_cast<double>(SDL_GetTicksNS()), period) / period;
  int h = bb_gfx_height_;
  if (bb_window_) {
    const SDL_DisplayMode *dm = SDL_GetCurrentDisplayMode(SDL_GetDisplayForWindow(bb_window_));
    if (dm && dm->h > 0) h = dm->h;
  }
  if (h < 1) h = 1;
  return static_cast<int>(t * h);
}

// VWait wartet im Original auf genau eine Austastluecke - das Argument
// frames liest bbVWait nicht. Hier bis zum naechsten Bildwechsel der Anzeige
// nach der Uhr; danach werden die Ereignisse abgeholt wie bei Flip.
void bb_VWait(int frames) {
  (void)frames;
  bb_plugin_tick_();   // Hook `frame` der Plugins (PLUGINS.md)
  const Uint64 period = static_cast<Uint64>(1e9 / bb_display_hz_());
  const Uint64 now = SDL_GetTicksNS();
  if (period > 0) SDL_DelayPrecise((now / period + 1) * period - now);
  bb_PollEvents();
}


// ---- Gamma (BUG-195) ----
//
// Wie gxGraphics: je Kanal eine Tabelle mit 256 Eintraegen zu 16 Bit.
// SetGamma speichert Ziel*257 (abgeschnitten, auf 0..65535 begrenzt, Index
// & 255), GammaRed/Green/Blue liefern Eintrag/257. Nur im Vollbild hat das
// Original eine Gamma-Steuerung: dort beginnt die Tabelle mit der des Systems,
// UpdateGamma setzt sie auf dem Bildschirm. Im Fenster beginnt sie mit 0..255
// (nicht *257 - GammaRed(100) ist 0.389105) und UpdateGamma tut nichts.
// Gemessen build/bug195_gamma_20261026. Jedes Graphics setzt die Tabelle
// zurueck; eine gesetzte Bildschirm-Tabelle wird dabei und am Programmende
// wiederhergestellt.
struct bb_GammaRamp_ { Uint16 c[3][256]; };
inline bb_GammaRamp_ bb_gamma_{};
inline bb_GammaRamp_ bb_gamma_sys_{};
inline bool bb_gamma_applied_ = false;

inline void bb_gamma_restore_() {
#ifdef _WIN32
  if (!bb_gamma_applied_) return;
  HDC dc = GetDC(nullptr);
  if (dc) { SetDeviceGammaRamp(dc, &bb_gamma_sys_); ReleaseDC(nullptr, dc); }
  bb_gamma_applied_ = false;
#endif
}

inline void bb_gamma_reset_() {
  bb_gamma_restore_();
  for (int k = 0; k < 256; ++k)
    bb_gamma_.c[0][k] = bb_gamma_.c[1][k] = bb_gamma_.c[2][k] = static_cast<Uint16>(k);
#ifdef _WIN32
  if (bb_gfx_fullscreen_) {
    HDC dc = GetDC(nullptr);
    if (dc) {
      bb_GammaRamp_ sys;
      if (GetDeviceGammaRamp(dc, &sys)) bb_gamma_ = sys;
      ReleaseDC(nullptr, dc);
    }
  }
#endif
}

inline Uint16 bb_gamma_word_(float d) {
  const float v = d * 257.0f;
  if (!(v > 0.0f)) return 0;
  if (v >= 65535.0f) return 65535;
  return static_cast<Uint16>(v);
}

void bb_SetGamma(int r, int g, int b, float dr, float dg, float db) {
  bb_gamma_.c[0][r & 255] = bb_gamma_word_(dr);
  bb_gamma_.c[1][g & 255] = bb_gamma_word_(dg);
  bb_gamma_.c[2][b & 255] = bb_gamma_word_(db);
}

void bb_UpdateGamma(int calibrate) {
  (void)calibrate;   // DDSGR_CALIBRATE: Kalibrierung des Treibers, gibt es nicht mehr
#ifdef _WIN32
  if (!bb_gfx_fullscreen_ || !bb_window_) return;
  HDC dc = GetDC(nullptr);
  if (!dc) return;
  if (!bb_gamma_applied_ && GetDeviceGammaRamp(dc, &bb_gamma_sys_)) {
    static const bool reg = (std::atexit(bb_gamma_restore_), true);
    (void)reg;
    bb_gamma_applied_ = true;
  }
  if (bb_gamma_applied_) SetDeviceGammaRamp(dc, &bb_gamma_);
  ReleaseDC(nullptr, dc);
#endif
}

float bb_GammaRed(int n)   { return bb_gamma_.c[0][n & 255] / 257.0f; }
float bb_GammaGreen(int n) { return bb_gamma_.c[1][n & 255] / 257.0f; }
float bb_GammaBlue(int n)  { return bb_gamma_.c[2][n & 255] / 257.0f; }

// BufferDirty sichert im Original den Inhalt eines Puffers gegen einen
// Verlust der Oberflaeche; hier geht nichts verloren.
void bb_BufferDirty(int buffer) { (void)buffer; }

// ---- GraphicsMode() ----
//
// Re-creates the window at a different resolution.  The refresh-rate parameter
// is accepted for API parity but ignored (SDL3 does not expose mode selection).

void bb_GraphicsMode(int w, int h, int depth, int rate) {
  (void)rate;
  bb_Graphics(w, h, depth, 0);
}

// ==========================================================================
// MILESTONE 39 — Buffer & Flip
// ==========================================================================

// ---- Buffer handle tokens ----
//
// BackBuffer() and FrontBuffer() return integer identifiers that programs
// store and pass to SetBuffer() / CopyRect().  SDL3 always renders into
// the same back-buffer surface internally; FrontBuffer is an alias here.

// BB_BACK_BUFFER_H, BB_FRONT_BUFFER_H und bb_active_buffer_ stehen in bb_api.h:
// bb_active_buffer_ ist der Vorgabewert von LockBuffer & Co., und den sieht
// das Programm (SPEED.md).

// GraphicsBuffer ist der aktuelle Zeichenpuffer (gx_canvas im Original,
// BUG-195).
int bb_GraphicsBuffer() { return bb_active_buffer_; }

// Texturpuffer liegen oberhalb aller Image-Puffer (bb_texture.h).
inline constexpr int BB_TEX_BUF_BASE_ = 0x40000000;
inline bool bb_buf_is_screen_(int buf) {
  return buf == BB_BACK_BUFFER_H || buf == BB_FRONT_BUFFER_H;
}

// ---- Frontpuffer (BUG-219) ----
//
// Im Fenster sind Front- und Backbuffer des Originals dieselbe Flaeche
// (gxRuntime::openWindowedGraphics: gxGraphics(...,fs,fs,...)), nur mit zwei
// Aenderungszaehlern. Ein Zeitgeber zeichnet das Fenster alle 100 ms neu, wenn
// ueber den Frontpuffer gezeichnet wurde - sobald das Programm Nachrichten
// abholt (Delay, WaitKey, KeyHit ...), in einer reinen Rechenschleife nicht.
// Was in den Backbuffer geht, erscheint erst mit Flip. Gemessen
// build/bug219_20261026/fb. Wir zeichnen ebenfalls in eine Flaeche; jedes
// Zeichnen auf den Bildschirm meldet hier seinen Puffer, angezeigt wird beim
// Abholen der Ereignisse (bb_front_show_). Im Vollbild hat das Original zwei
// getrennte Flaechen; dort zeigen wir dasselbe wie im Fenster.
// Zurueck auf den Bildschirm zeichnen: im 2D-Modus die Zieltextur
// bb_screen_tex_, im 3D-Modus das Fenster (BUG-221).
inline void bb_target_screen_() {
  if (bb_renderer_) SDL_SetRenderTarget(bb_renderer_, bb_screen_tex_);
}

inline bool   bb_front_dirty_    = false;
inline Uint64 bb_front_shown_ms_ = 0;
inline void bb_front_mark_(int buf) {
  if (buf == BB_FRONT_BUFFER_H) bb_front_dirty_ = true;
}

// Zeichnen in Image- und Texturpuffer: definiert in bb_canvas.h (BUG-141).
inline void bb_canvas_reset_(int buf);
inline void bb_canvas_origin_(int x, int y);
inline void bb_canvas_viewport_(int x, int y, int w, int h);
inline void bb_canvas_cls_();
inline void bb_canvas_plot_(int x, int y);
inline void bb_canvas_line_(int x0, int y0, int x1, int y1);
inline void bb_canvas_rect_(int x, int y, int w, int h, bool solid);
inline void bb_canvas_oval_(int x, int y, int w, int h, bool solid);
inline void bb_screen_oval_(int x, int y, int w, int h, bool solid);   // bb_canvas.h
inline void bb_canvas_text_(int x, int y, const bbString& s, int centerX, int centerY);

// Clear colour used by Cls() — defaults to black (0,0,0).
// bb_ClsColor() (M40) updates these three bytes.

inline Uint8 bb_cls_r_ = 0, bb_cls_g_ = 0, bb_cls_b_ = 0;

// ---- BackBuffer / FrontBuffer / SetBuffer ----

int bb_BackBuffer()  { return BB_BACK_BUFFER_H;  }
int bb_FrontBuffer() { return BB_FRONT_BUFFER_H; }

// SetBuffer(buf) — switch the active render target. Definiert nach
// Origin/Viewport, deren Zustand es zuruecksetzt.
void bb_SetBuffer(int buf);

// ---- Origin / Viewport ----
//
// Origin(x,y)       — offsets all draw coordinates by (x,y).
// Viewport(x,y,w,h) — clips rendering to the screen rectangle [x,y,w,h].
// Both are implemented via SDL_SetRenderViewport: it translates the draw
// coordinate origin AND clips to the viewport bounds in one call.
// Cls() respects the viewport — it only clears the viewport area (Blitz2D-correct).

inline int  bb_origin_x_ = 0, bb_origin_y_ = 0;
inline bool bb_viewport_active_ = false;
inline SDL_Rect bb_viewport_rect_ = {0, 0, 0, 0};

inline void bb_apply_viewport_() {
  if (!bb_renderer_) return;
  if (bb_origin_x_ == 0 && bb_origin_y_ == 0 && !bb_viewport_active_) {
    SDL_SetRenderViewport(bb_renderer_, nullptr);
    return;
  }
  SDL_Rect vp;
  if (bb_viewport_active_) {
    vp = { bb_origin_x_ + bb_viewport_rect_.x,
           bb_origin_y_ + bb_viewport_rect_.y,
           bb_viewport_rect_.w,
           bb_viewport_rect_.h };
  } else {
    int w = 0, h = 0;
    SDL_GetCurrentRenderOutputSize(bb_renderer_, &w, &h);   // Zieltextur (BUG-221)
    vp = { bb_origin_x_, bb_origin_y_,
           w - bb_origin_x_, h - bb_origin_y_ };
  }
  SDL_SetRenderViewport(bb_renderer_, &vp);
}

void bb_Origin(int x, int y) {
  if (!bb_buf_is_screen_(bb_active_buffer_)) { bb_canvas_origin_(x, y); return; }
  bb_origin_x_ = x; bb_origin_y_ = y;
  bb_apply_viewport_();
}

void bb_Viewport(int x, int y, int w, int h) {
  if (!bb_buf_is_screen_(bb_active_buffer_)) { bb_canvas_viewport_(x, y, w, h); return; }
  if (w <= 0 || h <= 0) {
    bb_viewport_active_ = false;
  } else {
    bb_viewport_active_ = true;
    bb_viewport_rect_ = { x, y, w, h };
  }
  bb_apply_viewport_();
}

// Wie bbSetBuffer im Original: der Puffer bekommt Origin 0 und sich selbst als
// Viewport; Farbe, Loeschfarbe und Schrift gelten ohnehin fuer alle Puffer.
// Image- und Texturpuffer zeichnen ueber bb_canvas.h (BUG-141).
void bb_SetBuffer(int buf) {
  bb_active_buffer_ = buf;
  if (bb_buf_is_screen_(buf)) {
    bb_origin_x_ = bb_origin_y_ = 0;
    bb_viewport_active_ = false;
    bb_apply_viewport_();
  } else {
    bb_canvas_reset_(buf);
  }
}

// ---- Cls() ----
//
// Clears the current render target to bb_cls_r_/g_/b_ (default black).
// Safe no-op when no renderer is available (headless / EndGraphics called).

void bb_Cls() {
  if (!bb_buf_is_screen_(bb_active_buffer_)) { bb_canvas_cls_(); return; }
  if (!bb_renderer_) return;
  bb_front_mark_(bb_active_buffer_);
  SDL_SetRenderDrawColor(bb_renderer_, bb_cls_r_, bb_cls_g_, bb_cls_b_, 255);
  SDL_RenderClear(bb_renderer_);
}

// ---- Flip() ----
//
// Presents the back buffer to the screen.
//  vblank : 1 = auf den Bildaufbau warten (Standard); 0 = nie warten.
//
// Im Vollbild wie im Fenster: `Flip` und `Flip 1` warten, nur `Flip 0` nicht.
// Das ist die Bedeutung des Arguments in Blitz3D (vwait=True als Vorgabe).
// Das heutige Original haelt sie im Fenster nicht mehr ein - gemessen am
// 2026-09-22 (build/flip_20260922) 164 fps im 2D- und 149 fps im 3D-Fenster
// auf 60 Hz, weil sein DirectDraw-Blit unter DWM nicht synchronisiert. Hobby-
// code ohne eigene Zeitbremse ist aber fuer die Bildwiederholrate geschrieben
// (18 von 76 Programmen in Pakz001/Blitz3d); ganz ohne Warten liefe er mit
// Tausenden Bildern je Sekunde und waere unspielbar. Entscheidung des Nutzers
// 2026-10-29 (BUG-178).
// SDL_SetRenderVSync is called only when the mode changes, so repeated
// Flip() calls with the same argument have no per-frame overhead.
// Events are pumped after every present so the game loop stays responsive
// even when the program does not call PollEvent() explicitly.

// 2D: die Zieltextur ins Fenster kopieren und anzeigen; sie selbst bleibt
// unveraendert stehen wie die Flaeche im Original (BUG-221). Ohne Textur
// (sie liess sich nicht anlegen) wie frueher direkt.
inline void bb_screen_present_() {
  if (!bb_screen_tex_) { SDL_RenderPresent(bb_renderer_); return; }
  SDL_SetRenderTarget(bb_renderer_, nullptr);
  SDL_SetRenderDrawColor(bb_renderer_, 0, 0, 0, 255);
  SDL_RenderClear(bb_renderer_);   // Raender der logischen Darstellung
  SDL_RenderTexture(bb_renderer_, bb_screen_tex_, nullptr, nullptr);
  SDL_RenderPresent(bb_renderer_);
  SDL_SetRenderTarget(bb_renderer_, bb_screen_tex_);
  bb_apply_viewport_();
}

// ---- VSync nachbilden, wo der Treiber es nicht tut (BUG-239) ----
//
// Flip und Flip 1 warten auf den Bildschirm (Entscheidung 2026-10-29). Unter
// WSLg (WSL auf Windows 11, OpenGL ueber Mesa nach Direct3D 12) uebergeht der
// Treiber das Swap-Intervall: ein drehender Wuerfel lief mit rund 680 Bildern
// je Sekunde, ein Spiel, das sich auf Flip als Takt verlaesst, viel zu
// schnell. Erkannt wird das am Takt selbst: kommen 30 Flip mit Warten in
// Folge schneller als in 80 % einer Bildschirmperiode zurueck, kann nicht
// gewartet worden sein - mit funktionierendem VSync ist das ausgeschlossen,
// mehr als zwei, drei Bilder puffert kein Treiber. (Zuerst galt eine halbe
// Periode; BLTZCRFT braucht unter WSL 9 ms je Bild und blieb darueber.)
// Ab dann haelt Flip den Takt selbst ein (auf die Bildwiederholrate des
// Bildschirms, ohne Angabe 60 Hz). Flip 0 bleibt frei. Nur unter WSL
// (bb_on_wsl_, bb_sdl.h): auf nativem Linux ist das ungetestet, und die
// Nutzer dort verwenden kein WSL - erst auf einen Bericht hin ausweiten.
// Unter Windows wartet der Treiber, dort ist der Teil nicht uebersetzt.
#ifndef _WIN32
inline bool   bb_vsync_emul_ = false;
inline int    bb_vsync_fast_ = 0;
inline Uint64 bb_vsync_last_ = 0;   // Rueckkehr des letzten Flip (ns)
inline Uint64 bb_vsync_next_ = 0;   // Soll-Zeit der naechsten Rueckkehr
inline Uint64 bb_vsync_period_ns_() {
  float hz = 0.0f;
  if (bb_window_)
    if (const SDL_DisplayMode* m = SDL_GetCurrentDisplayMode(SDL_GetDisplayForWindow(bb_window_)))
      hz = m->refresh_rate;
  if (hz < 20.0f || hz > 500.0f) hz = 60.0f;
  return static_cast<Uint64>(1e9 / hz);
}
inline void bb_vsync_after_present_(int want) {
  if (!bb_on_wsl_()) return;
  const Uint64 now = SDL_GetTicksNS();
  if (!want) { bb_vsync_last_ = now; bb_vsync_next_ = 0; bb_vsync_fast_ = 0; return; }
  const Uint64 period = bb_vsync_period_ns_();
  if (!bb_vsync_emul_) {
    if (bb_vsync_last_ && now - bb_vsync_last_ < period * 4 / 5) {
      if (++bb_vsync_fast_ >= 30) bb_vsync_emul_ = true;
    } else {
      bb_vsync_fast_ = 0;
    }
    bb_vsync_last_ = now;
    return;
  }
  // Mehr als ein Bild zu spaet (Laden, Fenster verschoben): neu ansetzen statt
  // aufzuholen.
  if (!bb_vsync_next_ || now > bb_vsync_next_ + period) bb_vsync_next_ = now;
  else if (now < bb_vsync_next_) SDL_DelayPrecise(bb_vsync_next_ - now);
  bb_vsync_next_ += period;
  bb_vsync_last_ = SDL_GetTicksNS();
}
#else
inline void bb_vsync_after_present_(int) {}
#endif

void bb_Flip(int vblank) {
  bb_plugin_tick_();   // Hook `frame` der Plugins (PLUGINS.md)
  const int want = vblank ? 1 : 0;   // BUG-178
  bb_front_dirty_ = false;   // Flip zeigt die ganze Flaeche (BUG-219)
  bb_front_shown_ms_ = SDL_GetTicks();
  if (bb_gl_active_) {
    // 3D mode: flush pending 2D draws, then swap the GL backbuffer. Der
    // 2D-Renderer zeichnet in denselben Backbuffer, laesst aber seinen eigenen
    // Kontext aktuell - Swap-Intervall und Swap gehoeren unserem (BUG-63).
    if (bb_renderer_) SDL_FlushRenderer(bb_renderer_);
    bb_gl_use_();
    if (want != bb_vsync_mode_) {
      SDL_GL_SetSwapInterval(want);
      bb_vsync_mode_ = want;
    }
    SDL_GL_SwapWindow(bb_window_);
    bb_vsync_after_present_(want);   // BUG-239
    bb_text_cache_age_();   // BUG-238
    bb_PollEvents();
    return;
  }
  if (!bb_renderer_) return;
  if (want != bb_vsync_mode_) {
    SDL_SetRenderVSync(bb_renderer_, want);
    bb_vsync_mode_ = want;
  }
  bb_screen_present_();
  bb_vsync_after_present_(want);   // BUG-239
  bb_text_cache_age_();   // BUG-238
  bb_PollEvents();
}

// Zeigt die Flaeche, wenn seit mindestens 100 ms ueber den Frontpuffer
// gezeichnet wurde (BUG-219). Im 2D-Modus genuegt das Kopieren der
// Zieltextur. Im 3D-Modus ist nach dem Anzeigen der Inhalt des Backbuffers
// undefiniert, die Flaeche muss aber bleiben wie im Original: vorher lesen,
// danach zurueckschreiben - wie Lock-/UnlockBuffer.
inline void bb_front_show_() {
  if (!bb_front_dirty_ || !bb_renderer_ || !bb_window_) return;
  const Uint64 now = SDL_GetTicks();
  if (now - bb_front_shown_ms_ < 100) return;
  bb_front_dirty_ = false;
  bb_front_shown_ms_ = now;
  if (!bb_gl_active_ && bb_screen_tex_) { bb_screen_present_(); return; }
  SDL_SetRenderViewport(bb_renderer_, nullptr);
  SDL_Surface* surf = SDL_RenderReadPixels(bb_renderer_, nullptr);
  SDL_Texture* tex = surf ? SDL_CreateTextureFromSurface(bb_renderer_, surf) : nullptr;
  if (surf) SDL_DestroySurface(surf);
  if (!tex) { bb_apply_viewport_(); return; }
  if (bb_gl_active_) {
    SDL_FlushRenderer(bb_renderer_);
    bb_gl_use_();
    SDL_GL_SwapWindow(bb_window_);
  } else {
    SDL_RenderPresent(bb_renderer_);
  }
  SDL_SetTextureBlendMode(tex, SDL_BLENDMODE_NONE);
  SDL_RenderTexture(bb_renderer_, tex, nullptr, nullptr);
  SDL_DestroyTexture(tex);
  bb_apply_viewport_();
  if (bb_gl_active_) {
    SDL_FlushRenderer(bb_renderer_);
    bb_gl_use_();
  }
}

inline void bb_gfx_idle_() {
  if (bb_window_) bb_PollEvents();
}

inline const bool bb_front_hook_reg_ =
    (bb_front_show_hook_ = bb_front_show_, bb_idle_hook_ = bb_gfx_idle_, true);

// ---- CopyRect() ----
//
// Copies a pixel rectangle from srcbuf to dstbuf.
// Full implementation requires render-to-texture (M46).
// For now: silent stub so existing programs compile without errors.
//
//  sx, sy       : source top-left
//  sw, sh       : source width and height (0 = whole buffer)
//  dx, dy       : destination top-left
//  srcbuf       : source buffer handle  (default 0: aktueller Puffer)
//  dstbuf       : destination buffer    (default 0: aktueller Puffer)
//
// Wie bbCopyRect im Original ein blit ohne Maske: Handle der Quelle,
// Origin und Viewport des Ziels gelten. Umgesetzt in bb_canvas.h (BUG-118).

inline void bb_canvas_copyrect_(int sx, int sy, int sw, int sh, int dx, int dy,
                                int srcbuf, int dstbuf);

void bb_CopyRect(int sx, int sy, int sw, int sh,
                        int dx, int dy,
                        int srcbuf,
                        int dstbuf) {
  bb_front_mark_(dstbuf ? dstbuf : bb_active_buffer_);
  bb_canvas_copyrect_(sx, sy, sw, sh, dx, dy,
                      srcbuf ? srcbuf : bb_active_buffer_,
                      dstbuf ? dstbuf : bb_active_buffer_);
}

// ==========================================================================
// MILESTONE 40 — Color & Pixel Primitives
// ==========================================================================

// ---- Current draw colour ----
//
// Set by Color(r,g,b); read back by ColorRed/Green/Blue().
// GetColor(x,y) samples a pixel and overwrites these bytes.
// All drawing functions (Plot, Line, Rect, …) use this colour.
//
// Default: white (255,255,255) — matches Blitz3D's startup state.

inline Uint8 bb_draw_r_ = 255, bb_draw_g_ = 255, bb_draw_b_ = 255;

// ---- Color(r, g, b) ----
//
// Sets the current draw colour.  Values are clamped to 0–255.
// Does NOT repaint anything already on screen.

void bb_Color(int r, int g, int b) {
  bb_draw_r_ = (Uint8)(r < 0 ? 0 : r > 255 ? 255 : r);
  bb_draw_g_ = (Uint8)(g < 0 ? 0 : g > 255 ? 255 : g);
  bb_draw_b_ = (Uint8)(b < 0 ? 0 : b > 255 ? 255 : b);
}

// ---- ClsColor(r, g, b) ----
//
// Sets the background clear colour used by Cls().
// Stored in bb_cls_r_/g_/b_ (declared in M39 section above).

void bb_ClsColor(int r, int g, int b) {
  bb_cls_r_ = (Uint8)(r < 0 ? 0 : r > 255 ? 255 : r);
  bb_cls_g_ = (Uint8)(g < 0 ? 0 : g > 255 ? 255 : g);
  bb_cls_b_ = (Uint8)(b < 0 ? 0 : b > 255 ? 255 : b);
}

// ---- ColorRed() / ColorGreen() / ColorBlue() ----
//
// Return the components of the current draw colour.

int bb_ColorRed()   { return (int)bb_draw_r_; }
int bb_ColorGreen() { return (int)bb_draw_g_; }
int bb_ColorBlue()  { return (int)bb_draw_b_; }

// ---- GetColor(x, y) ----
//
// Reads the pixel at (x, y) from the current render target and stores the
// result into the draw-colour state so ColorRed/Green/Blue() can read it.
//
// Implementation: SDL_RenderReadPixels() returns a 1×1 SDL_Surface* from
// which SDL_ReadSurfacePixel() extracts the RGBA bytes.  Both functions are
// SDL3 additions — no SDL2 equivalent.
//
// Returns 1 on success, 0 on failure (headless / out-of-bounds).
// Blitz3D treats GetColor as a statement; the return value is ignored.

// Ohne Rueckgabewert: im Original ist `GetColor x,y` eine Anweisung, die nur
// die aktuelle Zeichenfarbe setzt (BUG-44).
void bb_GetColor(int x, int y) {
  if (!bb_renderer_) return;
  SDL_Rect rect = {x, y, 1, 1};
  SDL_Surface* surf = SDL_RenderReadPixels(bb_renderer_, &rect);
  if (!surf) return;
  Uint8 r = 0, g = 0, b = 0, a = 255;
  SDL_ReadSurfacePixel(surf, 0, 0, &r, &g, &b, &a);
  SDL_DestroySurface(surf);
  bb_draw_r_ = r;
  bb_draw_g_ = g;
  bb_draw_b_ = b;
}

// ---- Rgb(r, g, b) → packed colour integer ----
//
// Returns the colour packed as (r << 16) | (g << 8) | b.
// Used with WritePixel / WritePixelFast and anywhere a packed colour is needed.
// Alpha bits are 0; WritePixel treats alpha=0 as fully opaque.

int bb_Rgb(int r, int g, int b) {
  return ((r & 0xFF) << 16) | ((g & 0xFF) << 8) | (b & 0xFF);
}

// ---- Plot(x, y) ----
//
// Draws a single pixel at (x, y) in the current draw colour.
// Safe no-op when no renderer is available.

void bb_Plot(int x, int y) {
  if (!bb_buf_is_screen_(bb_active_buffer_)) { bb_canvas_plot_(x, y); return; }
  if (!bb_renderer_) return;
  bb_front_mark_(bb_active_buffer_);
  SDL_SetRenderDrawColor(bb_renderer_, bb_draw_r_, bb_draw_g_, bb_draw_b_, 255);
  SDL_RenderPoint(bb_renderer_, (float)x, (float)y);
}

// ==========================================================================
// MILESTONE 41 — Line & Shape Primitives
// ==========================================================================

// ---- Line(x1, y1, x2, y2) ----
//
// Draws a straight line from (x1,y1) to (x2,y2) in the current draw colour.

void bb_Line(int x1, int y1, int x2, int y2) {
  if (!bb_buf_is_screen_(bb_active_buffer_)) { bb_canvas_line_(x1, y1, x2, y2); return; }
  if (!bb_renderer_) return;
  bb_front_mark_(bb_active_buffer_);
  SDL_SetRenderDrawColor(bb_renderer_, bb_draw_r_, bb_draw_g_, bb_draw_b_, 255);
  SDL_RenderLine(bb_renderer_, (float)x1, (float)y1, (float)x2, (float)y2);
}

// ---- Rect(x, y, w, h [, solid]) ----
//
// Draws a rectangle with top-left at (x,y), dimensions w×h.
//   solid = 1 (default) : filled rectangle
//   solid = 0           : outline only

void bb_Rect(int x, int y, int w, int h, int solid) {
  if (!bb_buf_is_screen_(bb_active_buffer_)) { bb_canvas_rect_(x, y, w, h, solid != 0); return; }
  if (!bb_renderer_) return;
  // Breite oder Hoehe <= 0 zeichnet im Original nichts (das Rechteck faellt
  // aus dem Clipping, gxCanvas::rect); SDL zeichnete es gespiegelt (BUG-209).
  if (w <= 0 || h <= 0) return;
  bb_front_mark_(bb_active_buffer_);
  SDL_SetRenderDrawColor(bb_renderer_, bb_draw_r_, bb_draw_g_, bb_draw_b_, 255);
  SDL_FRect r = { (float)x, (float)y, (float)w, (float)h };
  if (solid)
    SDL_RenderFillRect(bb_renderer_, &r);
  else
    SDL_RenderRect(bb_renderer_, &r);
}

// ---- Oval(x, y, w, h [, solid]) ----
//
// Draws an ellipse whose bounding box has top-left (x,y) and size w×h.
//   solid = 1 (default) : filled with horizontal scanlines
//   solid = 0           : outline via parametric point loop
//
// SDL3 has no native ellipse primitive; both paths are software-computed.

void bb_Oval(int x, int y, int w, int h, int solid) {
  if (!bb_buf_is_screen_(bb_active_buffer_)) { bb_canvas_oval_(x, y, w, h, solid != 0); return; }
  if (!bb_renderer_) return;
  if (w <= 0 || h <= 0) return;
  bb_front_mark_(bb_active_buffer_);
  SDL_SetRenderDrawColor(bb_renderer_, bb_draw_r_, bb_draw_g_, bb_draw_b_, 255);
  // Dasselbe Raster wie im Bildpuffer (bb_canvas.h, gxCanvas::oval, BUG-209).
  bb_screen_oval_(x, y, w, h, solid != 0);
}

// ---- Poly(x0, y0, x1, y1, x2, y2) ----
//
// Draws a filled triangle.  Blitz3D Poly has no solid parameter — it always
// fills.  Uses SDL_RenderGeometry so the triangle is hardware-accelerated.

void bb_Poly(int x0, int y0, int x1, int y1, int x2, int y2) {
  if (!bb_renderer_) return;
  bb_front_mark_(bb_active_buffer_);
  const float r = bb_draw_r_ / 255.0f;
  const float g = bb_draw_g_ / 255.0f;
  const float b = bb_draw_b_ / 255.0f;
  SDL_Vertex verts[3] = {
    { {(float)x0, (float)y0}, {r, g, b, 1.0f}, {0.0f, 0.0f} },
    { {(float)x1, (float)y1}, {r, g, b, 1.0f}, {0.0f, 0.0f} },
    { {(float)x2, (float)y2}, {r, g, b, 1.0f}, {0.0f, 0.0f} },
  };
  SDL_RenderGeometry(bb_renderer_, nullptr, verts, 3, nullptr, 0);
}

// ==========================================================================
// MILESTONE 42 — Text & Console Output
// ==========================================================================

// ---- Built-in 8×8 bitmap font (ASCII 0–127) ----
//
// Each entry is 8 bytes: one byte per pixel row, MSB = leftmost pixel.
// Characters 0x00–0x1F are all-zero (control / unused).
// Data is the classic VGA/CP437 8×8 bitmap font (public domain).

#include <cstdint>

static constexpr uint8_t bb_font8x8_[128][8] = {
    // 0x00–0x1F: control characters (blank glyphs)
    {0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},
    {0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},
    {0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},
    {0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},
    {0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},
    {0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},
    {0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},
    {0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},{0,0,0,0,0,0,0,0},
    // 0x20 SPACE
    {0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00},
    // 0x21 !
    {0x18,0x3C,0x3C,0x18,0x18,0x00,0x18,0x00},
    // 0x22 "
    {0x36,0x36,0x00,0x00,0x00,0x00,0x00,0x00},
    // 0x23 #
    {0x36,0x36,0x7F,0x36,0x7F,0x36,0x36,0x00},
    // 0x24 $
    {0x0C,0x3E,0x03,0x1E,0x30,0x1F,0x0C,0x00},
    // 0x25 %
    {0x00,0x63,0x33,0x18,0x0C,0x66,0x63,0x00},
    // 0x26 &
    {0x1C,0x36,0x1C,0x6E,0x3B,0x33,0x6E,0x00},
    // 0x27 '
    {0x06,0x06,0x03,0x00,0x00,0x00,0x00,0x00},
    // 0x28 (
    {0x18,0x0C,0x06,0x06,0x06,0x0C,0x18,0x00},
    // 0x29 )
    {0x06,0x0C,0x18,0x18,0x18,0x0C,0x06,0x00},
    // 0x2A *
    {0x00,0x66,0x3C,0xFF,0x3C,0x66,0x00,0x00},
    // 0x2B +
    {0x00,0x0C,0x0C,0x3F,0x0C,0x0C,0x00,0x00},
    // 0x2C ,
    {0x00,0x00,0x00,0x00,0x00,0x0C,0x0C,0x06},
    // 0x2D -
    {0x00,0x00,0x00,0x3F,0x00,0x00,0x00,0x00},
    // 0x2E .
    {0x00,0x00,0x00,0x00,0x00,0x0C,0x0C,0x00},
    // 0x2F /
    {0x60,0x30,0x18,0x0C,0x06,0x03,0x01,0x00},
    // 0x30 0
    {0x3E,0x63,0x73,0x7B,0x6F,0x67,0x3E,0x00},
    // 0x31 1
    {0x0C,0x0E,0x0C,0x0C,0x0C,0x0C,0x3F,0x00},
    // 0x32 2
    {0x1E,0x33,0x30,0x1C,0x06,0x33,0x3F,0x00},
    // 0x33 3
    {0x1E,0x33,0x30,0x1C,0x30,0x33,0x1E,0x00},
    // 0x34 4
    {0x38,0x3C,0x36,0x33,0x7F,0x30,0x78,0x00},
    // 0x35 5
    {0x3F,0x03,0x1F,0x30,0x30,0x33,0x1E,0x00},
    // 0x36 6
    {0x1C,0x06,0x03,0x1F,0x33,0x33,0x1E,0x00},
    // 0x37 7
    {0x3F,0x33,0x30,0x18,0x0C,0x0C,0x0C,0x00},
    // 0x38 8
    {0x1E,0x33,0x33,0x1E,0x33,0x33,0x1E,0x00},
    // 0x39 9
    {0x1E,0x33,0x33,0x3E,0x30,0x18,0x0E,0x00},
    // 0x3A :
    {0x00,0x0C,0x0C,0x00,0x00,0x0C,0x0C,0x00},
    // 0x3B ;
    {0x00,0x0C,0x0C,0x00,0x00,0x0C,0x0C,0x06},
    // 0x3C <
    {0x18,0x0C,0x06,0x03,0x06,0x0C,0x18,0x00},
    // 0x3D =
    {0x00,0x00,0x3F,0x00,0x00,0x3F,0x00,0x00},
    // 0x3E >
    {0x06,0x0C,0x18,0x30,0x18,0x0C,0x06,0x00},
    // 0x3F ?
    {0x1E,0x33,0x30,0x18,0x0C,0x00,0x0C,0x00},
    // 0x40 @
    {0x3E,0x63,0x7B,0x7B,0x7B,0x03,0x1E,0x00},
    // 0x41 A
    {0x0C,0x1E,0x33,0x33,0x3F,0x33,0x33,0x00},
    // 0x42 B
    {0x3F,0x66,0x66,0x3E,0x66,0x66,0x3F,0x00},
    // 0x43 C
    {0x3C,0x66,0x03,0x03,0x03,0x66,0x3C,0x00},
    // 0x44 D
    {0x1F,0x36,0x66,0x66,0x66,0x36,0x1F,0x00},
    // 0x45 E
    {0x7F,0x46,0x16,0x1E,0x16,0x46,0x7F,0x00},
    // 0x46 F
    {0x7F,0x46,0x16,0x1E,0x16,0x06,0x0F,0x00},
    // 0x47 G
    {0x3C,0x66,0x03,0x03,0x73,0x66,0x7C,0x00},
    // 0x48 H
    {0x33,0x33,0x33,0x3F,0x33,0x33,0x33,0x00},
    // 0x49 I
    {0x1E,0x0C,0x0C,0x0C,0x0C,0x0C,0x1E,0x00},
    // 0x4A J
    {0x78,0x30,0x30,0x30,0x33,0x33,0x1E,0x00},
    // 0x4B K
    {0x67,0x66,0x36,0x1E,0x36,0x66,0x67,0x00},
    // 0x4C L
    {0x0F,0x06,0x06,0x06,0x46,0x66,0x7F,0x00},
    // 0x4D M
    {0x63,0x77,0x7F,0x7F,0x6B,0x63,0x63,0x00},
    // 0x4E N
    {0x63,0x67,0x6F,0x7B,0x73,0x63,0x63,0x00},
    // 0x4F O
    {0x1C,0x36,0x63,0x63,0x63,0x36,0x1C,0x00},
    // 0x50 P
    {0x3F,0x66,0x66,0x3E,0x06,0x06,0x0F,0x00},
    // 0x51 Q
    {0x1E,0x33,0x33,0x33,0x3B,0x1E,0x38,0x00},
    // 0x52 R
    {0x3F,0x66,0x66,0x3E,0x36,0x66,0x67,0x00},
    // 0x53 S
    {0x1E,0x33,0x07,0x0E,0x38,0x33,0x1E,0x00},
    // 0x54 T
    {0x3F,0x2D,0x0C,0x0C,0x0C,0x0C,0x1E,0x00},
    // 0x55 U
    {0x33,0x33,0x33,0x33,0x33,0x33,0x3F,0x00},
    // 0x56 V
    {0x33,0x33,0x33,0x33,0x33,0x1E,0x0C,0x00},
    // 0x57 W
    {0x63,0x63,0x63,0x6B,0x7F,0x77,0x63,0x00},
    // 0x58 X
    {0x63,0x63,0x36,0x1C,0x1C,0x36,0x63,0x00},
    // 0x59 Y
    {0x33,0x33,0x33,0x1E,0x0C,0x0C,0x1E,0x00},
    // 0x5A Z
    {0x7F,0x63,0x31,0x18,0x4C,0x66,0x7F,0x00},
    // 0x5B [
    {0x1E,0x06,0x06,0x06,0x06,0x06,0x1E,0x00},
    // 0x5C backslash
    {0x03,0x06,0x0C,0x18,0x30,0x60,0x40,0x00},
    // 0x5D ]
    {0x1E,0x18,0x18,0x18,0x18,0x18,0x1E,0x00},
    // 0x5E ^
    {0x08,0x1C,0x36,0x63,0x00,0x00,0x00,0x00},
    // 0x5F _
    {0x00,0x00,0x00,0x00,0x00,0x00,0x00,0xFF},
    // 0x60 `
    {0x0C,0x0C,0x18,0x00,0x00,0x00,0x00,0x00},
    // 0x61 a
    {0x00,0x00,0x1E,0x30,0x3E,0x33,0x6E,0x00},
    // 0x62 b
    {0x07,0x06,0x06,0x3E,0x66,0x66,0x3B,0x00},
    // 0x63 c
    {0x00,0x00,0x1E,0x33,0x03,0x33,0x1E,0x00},
    // 0x64 d
    {0x38,0x30,0x30,0x3E,0x33,0x33,0x6E,0x00},
    // 0x65 e
    {0x00,0x00,0x1E,0x33,0x3F,0x03,0x1E,0x00},
    // 0x66 f
    {0x1C,0x36,0x06,0x0F,0x06,0x06,0x0F,0x00},
    // 0x67 g
    {0x00,0x00,0x6E,0x33,0x33,0x3E,0x30,0x1F},
    // 0x68 h
    {0x07,0x06,0x36,0x6E,0x66,0x66,0x67,0x00},
    // 0x69 i
    {0x0C,0x00,0x0E,0x0C,0x0C,0x0C,0x1E,0x00},
    // 0x6A j
    {0x30,0x00,0x30,0x30,0x30,0x33,0x33,0x1E},
    // 0x6B k
    {0x07,0x06,0x66,0x36,0x1E,0x36,0x67,0x00},
    // 0x6C l
    {0x0E,0x0C,0x0C,0x0C,0x0C,0x0C,0x1E,0x00},
    // 0x6D m
    {0x00,0x00,0x33,0x7F,0x7F,0x6B,0x63,0x00},
    // 0x6E n
    {0x00,0x00,0x1F,0x33,0x33,0x33,0x33,0x00},
    // 0x6F o
    {0x00,0x00,0x1E,0x33,0x33,0x33,0x1E,0x00},
    // 0x70 p
    {0x00,0x00,0x3B,0x66,0x66,0x3E,0x06,0x0F},
    // 0x71 q
    {0x00,0x00,0x6E,0x33,0x33,0x3E,0x30,0x78},
    // 0x72 r
    {0x00,0x00,0x3B,0x6E,0x66,0x06,0x0F,0x00},
    // 0x73 s
    {0x00,0x00,0x1E,0x03,0x1E,0x30,0x1F,0x00},
    // 0x74 t
    {0x08,0x0C,0x3E,0x0C,0x0C,0x2C,0x18,0x00},
    // 0x75 u
    {0x00,0x00,0x33,0x33,0x33,0x33,0x6E,0x00},
    // 0x76 v
    {0x00,0x00,0x33,0x33,0x33,0x1E,0x0C,0x00},
    // 0x77 w
    {0x00,0x00,0x63,0x6B,0x7F,0x7F,0x36,0x00},
    // 0x78 x
    {0x00,0x00,0x63,0x36,0x1C,0x36,0x63,0x00},
    // 0x79 y
    {0x00,0x00,0x33,0x33,0x33,0x3E,0x30,0x1F},
    // 0x7A z
    {0x00,0x00,0x3F,0x19,0x0C,0x26,0x3F,0x00},
    // 0x7B {
    {0x38,0x0C,0x0C,0x07,0x0C,0x0C,0x38,0x00},
    // 0x7C |
    {0x18,0x18,0x18,0x00,0x18,0x18,0x18,0x00},
    // 0x7D }
    {0x07,0x0C,0x0C,0x38,0x0C,0x0C,0x07,0x00},
    // 0x7E ~
    {0x6E,0x3B,0x00,0x00,0x00,0x00,0x00,0x00},
    // 0x7F DEL
    {0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00},
};

// ---- Print, Write, Input und Locate im Grafikmodus (BUG-252) ----
//
// Wie bbgraphics.cpp des Originals (startPrinting/endPrinting): mit offenem
// Grafikfenster schreiben Print und Write an die Schreibmarke in den
// Frontpuffer - gleich welcher Puffer gesetzt ist, ohne Origin und Viewport,
// in Color und mit der aktuellen Schrift. Reicht die naechste Zeile ueber den
// unteren Rand, rollt der Inhalt um den Rest nach oben, und die frei
// gewordene Flaeche bekommt die ClsColor. Input zeigt die Eingabe dort mit
// einem blinkenden Block. Bis BUG-252 ging das alles nur auf stdout, im
// Fenster stand nichts. Die Ausgabe auf stdout bleibt (Terminal, Tests).
// Graphics, Graphics3D und EndGraphics setzen die Marke auf 0,0.

inline int bb_curs_x_ = 0, bb_curs_y_ = 0;

struct bb_print_state_ {
  int buf, ox, oy;
  bool vpa;
  SDL_Rect vp;
};

// Rechteck des Bildschirms an eine andere Stelle kopieren (erst lesen, dann
// schreiben: Quelle und Ziel duerfen sich ueberlappen).
inline void bb_print_blit_(const SDL_Rect &src, int dx, int dy) {
  SDL_Surface *s = SDL_RenderReadPixels(bb_renderer_, &src);
  if (!s) return;
  SDL_Texture *t = SDL_CreateTextureFromSurface(bb_renderer_, s);
  SDL_DestroySurface(s);
  if (!t) return;
  SDL_SetTextureBlendMode(t, SDL_BLENDMODE_NONE);
  SDL_SetTextureScaleMode(t, SDL_SCALEMODE_NEAREST);
  const SDL_FRect d = { (float)dx, (float)dy, (float)src.w, (float)src.h };
  SDL_RenderTexture(bb_renderer_, t, nullptr, &d);
  SDL_DestroyTexture(t);
}

inline bool bb_print_begin_(bb_print_state_ &st) {
  if (!bb_renderer_ || !bb_window_) return false;
  st = { bb_active_buffer_, bb_origin_x_, bb_origin_y_, bb_viewport_active_, bb_viewport_rect_ };
  bb_active_buffer_ = BB_FRONT_BUFFER_H;
  bb_origin_x_ = bb_origin_y_ = 0;
  bb_viewport_active_ = false;
  bb_target_screen_();
  bb_apply_viewport_();
  const int w = bb_gfx_width_, h = bb_gfx_height_, fh = bb_FontHeight();
  const int dy = bb_curs_y_ + fh - h;
  if (dy > 0) {
    bb_curs_y_ = h - fh;
    if (h - dy > 0) bb_print_blit_({ 0, dy, w, h - dy }, 0, 0);
    SDL_SetRenderDrawColor(bb_renderer_, bb_cls_r_, bb_cls_g_, bb_cls_b_, 255);
    const SDL_FRect r = { 0.0f, (float)(h - dy), (float)w, (float)dy };
    SDL_RenderFillRect(bb_renderer_, &r);
  }
  bb_front_mark_(BB_FRONT_BUFFER_H);
  return true;
}

inline void bb_print_end_(const bb_print_state_ &st) {
  bb_active_buffer_ = st.buf;
  bb_origin_x_ = st.ox;
  bb_origin_y_ = st.oy;
  bb_viewport_active_ = st.vpa;
  bb_viewport_rect_ = st.vp;
  bb_apply_viewport_();
  bb_PollEvents();   // wie gx_runtime->idle() in endPrinting
}

// Print (newline) und Write; bb_console_out_ (bb_runtime.h) ruft das bei
// offenem Fenster zusaetzlich zur Ausgabe auf stdout.
inline void bb_gfx_print_(const bbString &s, bool newline) {
  bb_print_state_ st;
  if (!bb_print_begin_(st)) return;
  bb_Text(bb_curs_x_, bb_curs_y_, s, 0, 0);
  if (newline) {
    bb_curs_x_ = 0;
    bb_curs_y_ += bb_FontHeight();
  } else {
    bb_curs_x_ += bb_StringWidth(s);
  }
  bb_print_end_(st);
}

// Input im Fenster wie bbInput: Prompt an der Marke, dann die Zeile
// bearbeiten mit Links/Rechts, Pos1/Ende, Entf und Ruecktaste; Escape leert
// die Zeile, Enter beendet sie. Eine gehaltene Taste wiederholt nach 280 ms,
// dann alle 40 ms; der Block blinkt alle 320 ms. Ohne Fenster: false.
inline bool bb_gfx_input_(const bbString &prompt, bbString &out) {
  bb_print_state_ st;
  if (!bb_print_begin_(st)) return false;
  const int w = bb_gfx_width_, fh = bb_FontHeight(), y = bb_curs_y_;
  bb_Text(bb_curs_x_, y, prompt, 0, 0);
  bb_curs_x_ += bb_StringWidth(prompt);
  // Hintergrund der Zeile samt Prompt: darauf wird die Eingabe je Schritt
  // neu gezeichnet (p_canvas im Original)
  const SDL_Rect line = { 0, y, w, fh };
  SDL_Surface *bgs = SDL_RenderReadPixels(bb_renderer_, &line);
  SDL_Texture *bg = bgs ? SDL_CreateTextureFromSurface(bb_renderer_, bgs) : nullptr;
  if (bgs) SDL_DestroySurface(bgs);
  if (bg) {
    SDL_SetTextureBlendMode(bg, SDL_BLENDMODE_NONE);
    SDL_SetTextureScaleMode(bg, SDL_SCALEMODE_NEAREST);
  }
  const Uint8 cr = bb_draw_r_, cg = bb_draw_g_, cb = bb_draw_b_;
  std::string str;
  size_t curs = 0;
  auto draw = [&](bool block) {
    if (bg) {
      const SDL_FRect d = { 0.0f, (float)y, (float)w, (float)fh };
      SDL_RenderTexture(bb_renderer_, bg, nullptr, &d);
    }
    bb_Text(bb_curs_x_, y, str, 0, 0);
    if (block) {
      const int cx = bb_curs_x_ + bb_StringWidth(str.substr(0, curs));
      const int cw = bb_StringWidth(curs < str.size() ? str.substr(curs, 1) : std::string("X"));
      bb_draw_r_ = (Uint8)(255 - bb_cls_r_); bb_draw_g_ = (Uint8)(255 - bb_cls_g_); bb_draw_b_ = (Uint8)(255 - bb_cls_b_);
      bb_Rect(cx, y, cw, fh, 1);
      bb_draw_r_ = bb_cls_r_; bb_draw_g_ = bb_cls_g_; bb_draw_b_ = bb_cls_b_;
      if (curs < str.size()) bb_Text(cx, y, str.substr(curs, 1), 0, 0);
      bb_draw_r_ = cr; bb_draw_g_ = cg; bb_draw_b_ = cb;
    }
    bb_front_mark_(BB_FRONT_BUFFER_H);
  };
  int last_key = 0, rep_delay = 280;
  Uint64 last_time = 0;
  for (bool go = true; go;) {
    int key = 0;
    const Uint64 start = SDL_GetTicks();
    Sint64 shown = -1;
    while (bb_window_) {
      const Uint64 t = SDL_GetTicks();
      const Sint64 n = (Sint64)((t - start) / 320);
      if (n != shown) {
        shown = n;
        draw(!(n & 1));
      }
      if (bb_key_queue_head_ != bb_key_queue_tail_) {
        const int sc = (int)bb_key_queue_buf_[bb_key_queue_head_];
        bb_key_queue_head_ = (bb_key_queue_head_ + 1) % BB_KEY_QUEUE_CAP;
        const int dik = (sc > 0 && sc < 512) ? bb_sdl_to_blitz_[(size_t)sc] : 0;
        if (const int a = bb_key_to_ascii_(dik)) {
          rep_delay = 280;
          last_key = dik;
          last_time = t;
          key = a;
          break;
        }
        continue;
      }
      if (last_key && bb_KeyDown(last_key)) {
        if (t - last_time > (Uint64)rep_delay) {
          if (const int a = bb_key_to_ascii_(last_key)) {
            last_time += rep_delay;
            rep_delay = 40;
            key = a;
            break;
          }
        }
      } else {
        last_key = 0;
      }
      bb_plugin_tick_();   // Hook `frame` der Plugins (PLUGINS.md)
      SDL_Delay(20);
      bb_PollEvents();
    }
    switch (key) {
      case 0:  go = false; str.clear(); curs = 0; break;   // Fenster zu
      case 8:  if (curs) { str.erase(curs - 1, 1); --curs; } break;
      case 27: str.clear(); curs = 0; break;
      case 4:  if (curs < str.size()) str.erase(curs, 1); break;   // Entf
      case 1:  curs = 0; break;                                     // Pos1
      case 2:  curs = str.size(); break;                            // Ende
      case 31: if (curs) --curs; break;                             // links
      case 30: if (curs < str.size()) ++curs; break;                // rechts
      case 13: go = false; break;
      default:
        if (key >= 32 && key != 127) {
          str.insert(curs, 1, (char)key);
          ++curs;
        }
    }
  }
  if (bb_window_) draw(false);
  if (bg) SDL_DestroyTexture(bg);
  bb_curs_x_ = 0;
  bb_curs_y_ = y + fh;
  bb_print_end_(st);
  out = str;
  return true;
}

// Das Template bb_Write steht in bb_api.h (wie bb_Print)
// Wie Print: eine Kommazahl wird wie mit Str() geschrieben (BUG-68).
void bb_Write(float val)  { bb_console_out_(bb_Str((double)val), false, false); }
void bb_Write(double val) { bb_console_out_(bb_Str(val), false, false); }
void bb_Write(const bb_Ext &val) { bb_console_out_(bb_Str(static_cast<double>(val.v)), false, false); }

// ---- Locate(x, y) ----
//
// Mit Grafikfenster: Schreibmarke fuer Print, Write und Input in Pixeln, auf
// die Groesse des Bildschirms begrenzt wie bbLocate. Ohne Fenster (Text vor
// Graphics in der Konsole): Spalte x, Zeile y per ANSI-Folge, nur im Terminal.

#ifdef _WIN32
#  include <io.h>
#  define bb_isatty_stdout_ (_isatty(_fileno(stdout)))
#else
#  include <unistd.h>
#  define bb_isatty_stdout_ (isatty(fileno(stdout)))
#endif

void bb_Locate(int x, int y) {
    if (bb_window_) {
        bb_curs_x_ = x < 0 ? 0 : (x > bb_gfx_width_ ? bb_gfx_width_ : x);
        bb_curs_y_ = y < 0 ? 0 : (y > bb_gfx_height_ ? bb_gfx_height_ : y);
        return;
    }
    if (!bb_isatty_stdout_) return;
    std::cout << "\x1b[" << (y + 1) << ";" << (x + 1) << "H" << std::flush;
}

// ---- Text() ----
// Full implementation (bitmap + TTF dispatch) is in M43 below.

// ==========================================================================
// MILESTONE 43 — Font System (SDL3_ttf)
// ==========================================================================
//
// Design:
//   handle 0  = built-in 8×8 bitmap font (always available; active by default
//               and after SetFont(0) or after the active font is freed)
//   handle 1+ = user-loaded TTF fonts (bb_fonts_ vector, 1-based)
//
// When compiled with -DBB_HAS_SDL3_TTF:
//   - SDL3_ttf is used for real font loading, metrics and rendering
//   - bb_Text() switches between bitmap glyph (handle 0) and TTF (handle 1+)
// Without the define:
//   - All functions fall back to the built-in 8×8 bitmap metrics/glyphs

#ifdef BB_HAS_SDL3_TTF
#  include <SDL3_ttf/SDL_ttf.h>
#  include <filesystem>
#  ifndef _WIN32
#    include <dlfcn.h>        // fontconfig zur Laufzeit (bb_fc_load_)
#    include <type_traits>
#  endif
#endif

// ---- bb_Font_ struct ----

struct bb_Font_ {
    int  height = 8;
    int  width  = 8;
    int  scale  = 1;     // ganzzahlige Vergroesserung einer GDI-Bitmapschrift
    bool valid  = false;
#ifdef BB_HAS_SDL3_TTF
    TTF_Font* ttf = nullptr;
#endif
};

inline std::vector<bb_Font_> bb_fonts_(1); // slot 0 = built-in bitmap
inline int bb_active_font_ = 0;
inline bool bb_font_default_tried_ = false;   // Slot 0 wird beim ersten Gebrauch geladen

// ---- SDL3_ttf lifecycle ----

#ifdef BB_HAS_SDL3_TTF
inline bool bb_ttf_initialized_ = false;

inline void bb_ttf_ensure_() {
    if (bb_ttf_initialized_) return;
    if (TTF_Init()) bb_ttf_initialized_ = true;
}

// Called via bb_ttf_quit_hook_ from bb_sdl_quit_() at program end.
inline void bb_ttf_quit_impl_() {
    for (auto& f : bb_fonts_) {
        if (f.valid && f.ttf) { TTF_CloseFont(f.ttf); f.ttf = nullptr; }
    }
    if (bb_ttf_initialized_) { TTF_Quit(); bb_ttf_initialized_ = false; }
    bb_font_default_tried_ = false;
}

// Register the quit hook at startup using the inline-bool trick.
inline const bool bb_ttf_hook_reg_ = (bb_ttf_quit_hook_ = bb_ttf_quit_impl_, true);

// Resolve "Arial" → absolute path: try as-is, then C:\Windows\Fonts\, then
// common Linux font dirs.  Returns "" if not found.
#ifdef _WIN32
// Familiennamen ueber die Schriftliste von Windows aufloesen (BUG-218):
// "Arial Black" liegt in ariblk.ttf, "Times New Roman" in times.ttf. Das
// Original fragt GDI nach dem Namen; eine Suche nach "<Name>.ttf" fand nur
// Schriften, deren Datei zufaellig so heisst, alle anderen fielen still auf
// die eingebaute 8-Pixel-Schrift zurueck. Eintraege wie
// "Arial Black (TrueType)" = "ariblk.ttf" (HKLM, relativ zum Fonts-Ordner)
// oder mit vollem Pfad (HKCU, pro Benutzer); mehrere Familien in einer Datei
// stehen mit " & " getrennt.
inline bbString bb_font_registry_(const bbString& want_lower) {
    const char* key = "SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts";
    const char* windir = std::getenv("WINDIR");
    const bbString fontsDir = (windir ? bbString(windir) : bbString("C:\\Windows")) + "\\Fonts\\";
    for (HKEY root : {HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE}) {
        HKEY k;
        if (RegOpenKeyExA(root, key, 0, KEY_READ, &k) != ERROR_SUCCESS) continue;
        bbString found;
        for (DWORD i = 0; found.empty(); ++i) {
            char vname[512]; DWORD vlen = sizeof(vname);
            BYTE data[1024];  DWORD dlen = sizeof(data) - 1, type = 0;
            if (RegEnumValueA(k, i, vname, &vlen, nullptr, &type, data, &dlen) != ERROR_SUCCESS) break;
            if (type != REG_SZ) continue;
            data[dlen] = 0;
            bbString n(vname, vlen);
            const size_t paren = n.rfind(" (");
            if (paren != bbString::npos) n = n.substr(0, paren);
            for (auto& c : n) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
            size_t a = 0;
            while (a <= n.size()) {
                size_t b = n.find(" & ", a);
                if (b == bbString::npos) b = n.size();
                if (n.substr(a, b - a) == want_lower) {
                    bbString file(reinterpret_cast<char*>(data));
                    found = (file.find(':') != bbString::npos) ? file : fontsDir + file;
                    break;
                }
                a = b + 3;
            }
        }
        RegCloseKey(k);
        if (!found.empty()) return found;
    }
    return "";
}
#else
// fontconfig (libfontconfig.so.1) wird erst zur Laufzeit geladen: ein Programm
// bekommt dadurch keine feste Abhaengigkeit, und fehlt die Bibliothek, bleibt
// die Suche nach "<name>.ttf". Die Konstanten sind die stabilen Werte aus
// fontconfig.h (FC_WEIGHT_BOLD 200, FC_SLANT_ITALIC 100, FcMatchPattern 0,
// FcResultMatch 0).
struct bb_Fc_ {
    bool tried = false, ok = false;
    void* (*patternCreate)() = nullptr;
    int   (*patternAddString)(void*, const char*, const unsigned char*) = nullptr;
    int   (*patternAddInteger)(void*, const char*, int) = nullptr;
    int   (*configSubstitute)(void*, void*, int) = nullptr;
    void  (*defaultSubstitute)(void*) = nullptr;
    void* (*fontMatch)(void*, void*, int*) = nullptr;
    int   (*patternGetString)(void*, const char*, int, unsigned char**) = nullptr;
    int   (*patternGetInteger)(void*, const char*, int, int*) = nullptr;
    void  (*patternDestroy)(void*) = nullptr;
};
inline bb_Fc_ bb_fc_;

inline bool bb_fc_load_() {
    bb_Fc_& f = bb_fc_;
    if (f.tried) return f.ok;
    f.tried = true;
    void* lib = dlopen("libfontconfig.so.1", RTLD_LAZY | RTLD_LOCAL);
    if (!lib) return false;
    auto sym = [lib](auto& fn, const char* n) {
        fn = reinterpret_cast<std::remove_reference_t<decltype(fn)>>(dlsym(lib, n));
        return fn != nullptr;
    };
    f.ok = sym(f.patternCreate, "FcPatternCreate") &&
           sym(f.patternAddString, "FcPatternAddString") &&
           sym(f.patternAddInteger, "FcPatternAddInteger") &&
           sym(f.configSubstitute, "FcConfigSubstitute") &&
           sym(f.defaultSubstitute, "FcDefaultSubstitute") &&
           sym(f.fontMatch, "FcFontMatch") &&
           sym(f.patternGetString, "FcPatternGetString") &&
           sym(f.patternGetInteger, "FcPatternGetInteger") &&
           sym(f.patternDestroy, "FcPatternDestroy");
    return f.ok;
}

// Datei der Schrift, die fontconfig fuer Familie und Stil waehlt; leer ohne
// fontconfig. *styled: die Datei hat den verlangten Stil selbst (sonst
// setzt SDL_ttf Fett und Kursiv kuenstlich).
inline bbString bb_fc_match_(const bbString& family, bool bold, bool italic, bool* styled) {
    if (!bb_fc_load_()) return "";
    bb_Fc_& f = bb_fc_;
    void* pat = f.patternCreate();
    if (!pat) return "";
    f.patternAddString(pat, "family", reinterpret_cast<const unsigned char*>(family.c_str()));
    if (bold)   f.patternAddInteger(pat, "weight", 200);
    if (italic) f.patternAddInteger(pat, "slant", 100);
    f.configSubstitute(nullptr, pat, 0);
    f.defaultSubstitute(pat);
    int res = 0;
    void* m = f.fontMatch(nullptr, pat, &res);
    f.patternDestroy(pat);
    if (!m) return "";
    bbString file;
    unsigned char* s = nullptr;
    if (f.patternGetString(m, "file", 0, &s) == 0 && s) file = reinterpret_cast<char*>(s);
    if (styled && (bold || italic)) {
        int w = 80, sl = 0;
        f.patternGetInteger(m, "weight", 0, &w);
        f.patternGetInteger(m, "slant", 0, &sl);
        *styled = (!bold || w >= 180) && (!italic || sl >= 100);
    }
    f.patternDestroy(m);
    return file;
}
#endif

inline bbString bb_find_font_file_(const bbString& name, bool bold = false, bool italic = false,
                                   bool* styled = nullptr) {
    namespace fs = std::filesystem;
    if (styled) *styled = false;

    // 1. Name as provided (absolute or relative path with extension)
    if (fs::exists(bb_path_(name))) return name;   // ANSI (BUG-202)

    // 2. Append .ttf
    bbString withExt = name + ".ttf";
    if (fs::exists(bb_path_(withExt))) return withExt;

    // 3. Windows Fonts directory
    bbString lower = name;
    for (auto& c : lower) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));

#ifdef _WIN32
    // Erst die Schrift mit dem gewuenschten Stil ("Arial Bold"), dann die
    // Familie; reine GDI-Bitmapschriften auf die naechste TrueType-Schrift.
    bbString fam = lower;
    if (fam == "courier" || fam == "fixedsys" || fam == "terminal" || fam == "system")
        fam = "courier new";
    else if (fam == "ms sans serif") fam = "microsoft sans serif";
    else if (fam == "ms serif")      fam = "times new roman";
    if (bold || italic) {
        const bbString suffix = bold && italic ? " bold italic" : bold ? " bold" : " italic";
        for (const bbString& f : {lower, fam}) {
            bbString p = bb_font_registry_(f + suffix);
            if (!p.empty() && fs::exists(bb_path_(p))) { if (styled) *styled = true; return p; }
        }
    }
    for (const bbString& f : {lower, fam}) {
        bbString p = bb_font_registry_(f);
        if (!p.empty() && fs::exists(bb_path_(p))) return p;
    }
    const char* windir = std::getenv("WINDIR");
    bbString fontsDir  = (windir ? bbString(windir) : bbString("C:\\Windows")) + "\\Fonts\\";
    for (const bbString& n : {lower, name}) {
        bbString p = fontsDir + n + ".ttf";
        if (fs::exists(bb_path_(p))) return p;
    }
#else
    // Unter Linux kennt fontconfig die installierten Schriften und ersetzt
    // eine fehlende Familie wie GDI durch eine passende andere - mit
    // fonts-liberation metrisch gleich: Arial -> Liberation Sans, Times New
    // Roman -> Liberation Serif, Courier New -> Liberation Mono.
    bbString fam = lower;
    if (fam == "courier" || fam == "fixedsys" || fam == "terminal" || fam == "system")
        fam = "courier new";
    else if (fam == "ms sans serif") fam = "microsoft sans serif";
    else if (fam == "ms serif")      fam = "times new roman";
    {
        bbString p = bb_fc_match_(fam, bold, italic, styled);
        if (!p.empty() && fs::exists(bb_path_(p))) return p;
    }
    // Ohne fontconfig: die ueblichen Ordner nach "<name>.ttf" absuchen
    for (const char* dir : {
            "/usr/share/fonts/truetype/",
            "/usr/share/fonts/TTF/",
            "/usr/local/share/fonts/",
            "/System/Library/Fonts/",
            "/Library/Fonts/" }) {
        for (const bbString& n : {lower, name}) {
            bbString p = bbString(dir) + n + ".ttf";
            if (fs::exists(p)) return p;
        }
    }
#endif
    return "";
}

#ifdef _WIN32
// FontWidth und FontHeight sind im Original tmMaxCharWidth und tmHeight von
// GDI fuer CreateFont(height, ..., FW_BOLD/FW_REGULAR, italic, underline, 0,
// ANSI_CHARSET, ...) - die groesste Zeichenbreite der Schrift nach dem
// Hinting, nicht die Breite von "M" (Arial 12: 24 statt 8; gemessen
// build/bug139_fw_20261026). Aus den TrueType-Tabellen allein ergibt sie
// sich nicht, deshalb fragen wir GDI wie das Original. Eine vorhandene
// Schriftdatei bleibt bei den Werten von SDL_ttf (BUG-139); ein Dateiname
// ohne Datei kommt als Familienname an (BUG-227).
inline void bb_gdi_font_metrics_(const bbString& name, int height, bool bold, bool italic,
                                 bool underline, int& width, int& cell) {
    if (name.find('.') != bbString::npos) return;
    HFONT hf = CreateFontA(height, 0, 0, 0, bold ? FW_BOLD : FW_REGULAR, italic, underline, 0,
                           ANSI_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, DEFAULT_QUALITY,
                           DEFAULT_PITCH | FF_DONTCARE, name.c_str());
    if (!hf) return;
    HDC dc = CreateCompatibleDC(nullptr);
    HGDIOBJ old = SelectObject(dc, hf);
    TEXTMETRICA tm = {};
    if (GetTextMetricsA(dc, &tm) && tm.tmMaxCharWidth > 0) {
        width = tm.tmMaxCharWidth;
        cell = tm.tmHeight;
    }
    SelectObject(dc, old);
    DeleteDC(dc);
    DeleteObject(hf);
}

// GDI-Bitmapschrift "Courier" (coure.fon, Groessen 13, 16 und 20 Pixel). GDI
// nimmt die groesste Groesse, die - auch ganzzahlig vergroessert - nicht ueber
// der verlangten Hoehe liegt, mindestens 13: LoadFont("courier",12) ist 13
// hoch, 24 ergibt 20, 26 ergibt 2 x 13, 36 ergibt 2 x 16. Sie ist auch die
// Standardschrift des Originals (gxGraphics: loadFont("courier",12)): 13
// Pixel hoch, 8 breit. Wir hatten eine eingebaute 8x8-Schrift, Textzeilen
// standen enger als im Original (BUG-139). SDL_ttf oeffnet die .fon-Datei
// ueber FreeType mit denselben Massen. Gemessen build/bug139_20261026/sizes.
inline bool bb_open_courier_(int height, bool bold, bool italic, bool underline, bb_Font_& f) {
    const char* windir = std::getenv("WINDIR");
    const bbString path = (windir ? bbString(windir) : bbString("C:\\Windows")) + "\\Fonts\\coure.fon";
    static const int faces[3] = { 13, 16, 20 };
    int face = 0, scale = 1, best = 0;
    for (int i = 0; i < 3; ++i)
        for (int k = 1; faces[i] * k <= height; ++k)
            if (faces[i] * k > best) { best = faces[i] * k; face = i; scale = k; }
    SDL_PropertiesID p = SDL_CreateProperties();
    SDL_SetStringProperty(p, TTF_PROP_FONT_CREATE_FILENAME_STRING, bb_utf8_(path).c_str());
    SDL_SetNumberProperty(p, TTF_PROP_FONT_CREATE_FACE_NUMBER, face);
    SDL_SetFloatProperty(p, TTF_PROP_FONT_CREATE_SIZE_FLOAT, 12.0f);
    TTF_Font* ttf = TTF_OpenFontWithProperties(p);
    SDL_DestroyProperties(p);
    if (!ttf) return false;
    int style = TTF_STYLE_NORMAL;
    if (bold)      style |= TTF_STYLE_BOLD;
    if (italic)    style |= TTF_STYLE_ITALIC;
    if (underline) style |= TTF_STYLE_UNDERLINE;
    if (style != TTF_STYLE_NORMAL) TTF_SetFontStyle(ttf, style);
    int mw = 0, mh = 0;
    f.ttf    = ttf;
    f.scale  = scale;
    f.valid  = true;
    f.height = TTF_GetFontHeight(ttf) * scale;
    f.width  = (TTF_GetStringSize(ttf, "M", 1, &mw, &mh) && mw > 0 ? mw : 8) * scale;
    return true;
}
#endif

// Die Hoehe, die GDI fuer die Bitmapschrift "Courier" waehlt (siehe
// bb_open_courier_): die groesste der Groessen 13, 16, 20 - auch ganzzahlig
// vergroessert -, die nicht ueber der verlangten liegt, mindestens 13.
// Ausserhalb von Windows gibt es coure.fon nicht; dort wird eine
// Festbreitenschrift auf diese Hoehe gebracht, damit Zeilen gleich weit
// auseinander stehen.
inline int bb_courier_height_(int height) {
    static const int faces[3] = { 13, 16, 20 };
    int best = 13;
    for (int i = 0; i < 3; ++i)
        for (int k = 1; faces[i] * k <= height; ++k)
            if (faces[i] * k > best) best = faces[i] * k;
    return best;
}

// Eine TrueType-Datei so oeffnen, dass TTF_GetFontHeight die verlangte
// Zellenhoehe trifft (siehe bb_LoadFont). false, wenn SDL_ttf sie nicht oeffnet.
inline bool bb_ttf_open_sized_(const bbString& path, int height, bool styled, bool bold,
                               bool italic, bool underline, bb_Font_& f) {
    TTF_Font* ttf = TTF_OpenFont(bb_sdl_path_(path).c_str(), static_cast<float>(height));   // SDL will UTF-8
    if (!ttf) return false;
    const int h0 = TTF_GetFontHeight(ttf);
    if (h0 > 0 && h0 != height)
        TTF_SetFontSize(ttf, static_cast<float>(height) * height / h0);
    int style = TTF_STYLE_NORMAL;
    if (!styled && bold)   style |= TTF_STYLE_BOLD;
    if (!styled && italic) style |= TTF_STYLE_ITALIC;
    if (underline)         style |= TTF_STYLE_UNDERLINE;
    if (style != TTF_STYLE_NORMAL) TTF_SetFontStyle(ttf, style);
    f.ttf    = ttf;
    f.valid  = true;
    f.height = TTF_GetFontHeight(ttf);
    // Measure a representative character for the cell width
    int mw = 0, mh = 0;
    if (TTF_GetStringSize(ttf, "M", 1, &mw, &mh) && mw > 0)
        f.width = mw;
    else
        f.width = f.height / 2;
    return true;
}
#endif // BB_HAS_SDL3_TTF

// Die aktive Schrift; Slot 0, die Standardschrift, wird beim ersten Gebrauch
// als Courier 12 geladen - ausserhalb von Windows als Festbreitenschrift in
// derselben Hoehe (13). Ohne SDL_ttf bleibt es die eingebaute 8x8-Schrift.
inline bb_Font_& bb_font_active_() {
    if (bb_active_font_ > 0 && bb_active_font_ < static_cast<int>(bb_fonts_.size()))
        return bb_fonts_[bb_active_font_];
    if (!bb_font_default_tried_) {
        bb_font_default_tried_ = true;
#ifdef BB_HAS_SDL3_TTF
        bb_ttf_ensure_();
        bb_Font_ f;
#  ifdef _WIN32
        if (bb_ttf_initialized_ && bb_open_courier_(12, false, false, false, f)) bb_fonts_[0] = f;
#  else
        if (bb_ttf_initialized_) {
            const bbString path = bb_find_font_file_("courier");
            if (!path.empty() &&
                bb_ttf_open_sized_(path, bb_courier_height_(12), false, false, false, false, f))
                bb_fonts_[0] = f;
        }
#  endif
#endif
    }
    return bb_fonts_[0];
}

// ---- LoadFont(name, height [, bold [, italic [, underline]]]) → handle ----
//
// Opens a TTF font file and returns a handle ≥1.
// Falls back gracefully: if SDL3_ttf is not compiled in, or neither the font
// nor Arial can be found, returns a handle with 8×8 bitmap metrics (no crash).

// Vorgabehoehe 12 wie im Original (rtSym "%LoadFont$fontname%height=12...",
// BUG-139). Die Hoehe ist dort die Zellenhoehe, die GDI einhaelt -
// LoadFont("Arial",40) misst 40. SDL_ttf liest die Zahl als Punktgroesse und
// lieferte 45; deshalb wird die Groesse so umgerechnet, dass TTF_GetFontHeight
// die verlangte Hoehe trifft. Fett, kursiv, unterstrichen: die Datei des
// Stils, wenn es eine gibt, sonst die Stile von SDL_ttf.
int bb_LoadFont(const bbString& name, int height,
                       int bold, int italic,
                       int underline) {
    if (height <= 0) return 0;

    bb_Font_ f;
    f.height = 8;
    f.width  = 8;
    f.valid  = true;

#ifdef BB_HAS_SDL3_TTF
    bb_ttf_ensure_();
    // Ein Name mit Punkt ist im Original eine Schriftdatei (gxGraphics::
    // loadFont): es versucht AddFontResource mit der Datei und nimmt dann den
    // Namen ohne Ordner und ohne Endung - ab dem ersten Punkt - als Familie.
    // Fehlt die Datei, wird es so die installierte Schrift gleichen Namens:
    // LoadFont("verdana.ttf",12) ist Verdana (BUG-227). Liegt die Datei da,
    // laden wir sie selbst.
    bbString face = name;
    const size_t dot = name.find('.');
    if (dot != bbString::npos) {
        face = name.substr(0, dot);
        const size_t sl = face.find_last_of("\\/");
        if (sl != bbString::npos) face = face.substr(sl + 1);
    }
    const bool isFile = dot != bbString::npos &&
                        std::filesystem::exists(bb_path_(name));   // ANSI (BUG-202)
    bbString fam = face;
    for (auto& c : fam) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
#ifdef _WIN32
    if (bb_ttf_initialized_ && !isFile && fam == "courier" &&
        bb_open_courier_(height, bold != 0, italic != 0, underline != 0, f)) {
        bb_fonts_.push_back(f);
        return static_cast<int>(bb_fonts_.size()) - 1;
    }
#else
    // Ersatz fuer die Bitmapschrift: gleiche Hoehe wie unter Windows
    if (!isFile && fam == "courier") height = bb_courier_height_(height);
#endif
    if (bb_ttf_initialized_) {
        bool styled = false;
        bbString path = isFile ? name : bb_find_font_file_(face, bold != 0, italic != 0, &styled);
        // Eine unbekannte Familie ersetzt GDI im Original durch eine andere
        // Schrift, gemessen mit denselben Massen wie Arial - nicht durch die
        // eingebaute 8x8-Schrift (BUG-227).
        if (path.empty()) path = bb_find_font_file_("arial", bold != 0, italic != 0, &styled);
        if (!path.empty() &&
            bb_ttf_open_sized_(path, height, styled, bold != 0, italic != 0, underline != 0, f)) {
#ifdef _WIN32
            if (!isFile)   // GDI kennt die Familie unter `face`
                bb_gdi_font_metrics_(face, height, bold != 0, italic != 0, underline != 0,
                                     f.width, f.height);
#endif
        }
    }
#endif

    bb_fonts_.push_back(f);
    return static_cast<int>(bb_fonts_.size()) - 1;
}

// ---- SetFont(handle) ----

void bb_SetFont(int handle) {
    if (handle == 0) { bb_active_font_ = 0; return; }
    if (handle > 0 && handle < static_cast<int>(bb_fonts_.size())
        && bb_fonts_[handle].valid)
        bb_active_font_ = handle;
}

inline void bb_gfx_reset_draw_state_(int buffer) {
    bb_gamma_reset_();   // neue Gamma-Tabelle wie gxGraphics (BUG-195)
    bb_draw_r_ = bb_draw_g_ = bb_draw_b_ = 255;
    bb_cls_r_  = bb_cls_g_  = bb_cls_b_  = 0;
    bb_active_font_ = 0;
    bb_active_buffer_ = buffer;
    bb_origin_x_ = bb_origin_y_ = 0;
    bb_viewport_active_ = false;
    bb_curs_x_ = bb_curs_y_ = 0;   // Schreibmarke von Print (BUG-252)
}

// ---- FreeFont(handle) ----

void bb_FreeFont(int handle) {
    if (handle > 0 && handle < static_cast<int>(bb_fonts_.size())) {
#ifdef BB_HAS_SDL3_TTF
        if (bb_fonts_[handle].ttf) {
            TTF_CloseFont(bb_fonts_[handle].ttf);
            bb_fonts_[handle].ttf = nullptr;
            // BUG-238: der Schluessel enthaelt die Adresse der Schrift, und
            // eine neue Schrift kann dieselbe bekommen
            bb_text_cache_clear_();
        }
#endif
        bb_fonts_[handle] = bb_Font_{};
        if (bb_active_font_ == handle) bb_active_font_ = 0;
    }
}

// ---- FontWidth() / FontHeight() ----

int bb_FontWidth() {
    return bb_font_active_().width;
}

int bb_FontHeight() {
    return bb_font_active_().height;
}

// ---- StringWidth(s) / StringHeight(s) ----
//
// Pixel extents of s with the active font.
// With SDL3_ttf: uses TTF_GetStringSize(font, text, 0, &w, &h) for accurate metrics.
// Bitmap fallback: len × FontWidth() / FontHeight().

int bb_StringWidth(const bbString& s) {
#ifdef BB_HAS_SDL3_TTF
    const bb_Font_& f = bb_font_active_();
    if (f.ttf) {
        int w = 0, h = 0;
        // Blitz-Strings sind ANSI, SDL_ttf will UTF-8 - sonst misst "\xe4" das
        // Ersatzzeichen (BUG-203).
        TTF_GetStringSize(f.ttf, bb_utf8_(s).c_str(), 0, &w, &h);
        return w * f.scale;
    }
#endif
    return static_cast<int>(s.size()) * bb_FontWidth();
}

int bb_StringHeight(const bbString& s) {
#ifdef BB_HAS_SDL3_TTF
    const bb_Font_& f = bb_font_active_();
    if (f.ttf) {
        int w = 0, h = 0;
        TTF_GetStringSize(f.ttf, bb_utf8_(s).c_str(), 0, &w, &h);
        return h * f.scale;
    }
#endif
    (void)s;
    return bb_FontHeight();
}

// ---- TTF render helper ----

void bb_Text_ttf_(int x, int y, const bbString& s,
                          int centerX, int centerY) {
#ifdef BB_HAS_SDL3_TTF
    const bb_Font_& f = bb_font_active_();
    SDL_Color fg   = { bb_draw_r_, bb_draw_g_, bb_draw_b_, 255 };
    // Schon gerendert? (BUG-238) Schluessel: Schrift, Vergroesserung, Farbe, Text
    std::string key;
    key.reserve(sizeof(void*) + 4 + s.size());
    const void* fp = f.ttf;
    key.append(reinterpret_cast<const char*>(&fp), sizeof fp);
    key += static_cast<char>(f.scale);
    key += static_cast<char>(fg.r); key += static_cast<char>(fg.g); key += static_cast<char>(fg.b);
    key.append(s.data(), s.size());
    SDL_Texture* tex = nullptr;
    for (auto& e : bb_text_cache_) {
        if (e.key == key) { e.used = bb_text_frame_; tex = e.tex; break; }
    }
    if (!tex) {
        SDL_Surface* surf = TTF_RenderText_Blended(f.ttf, bb_utf8_(s).c_str(), 0, fg);   // BUG-203
        if (!surf) return;
        if (f.scale > 1) {
            SDL_Surface* big = SDL_ScaleSurface(surf, surf->w * f.scale, surf->h * f.scale, SDL_SCALEMODE_NEAREST);
            SDL_DestroySurface(surf);
            if (!big) return;
            surf = big;
        }
        tex = SDL_CreateTextureFromSurface(bb_renderer_, surf);
        SDL_DestroySurface(surf);
        if (!tex) return;
        // Ohne Flip (nur Frontpuffer) waechst der Speicher nicht endlos: die
        // am laengsten unbenutzte Zeile weicht.
        if (bb_text_cache_.size() >= BB_TEXT_CACHE_MAX) {
            size_t old = 0;
            for (size_t i = 1; i < bb_text_cache_.size(); ++i)
                if (bb_text_cache_[i].used < bb_text_cache_[old].used) old = i;
            SDL_DestroyTexture(bb_text_cache_[old].tex);
            bb_text_cache_.erase(bb_text_cache_.begin() + static_cast<std::ptrdiff_t>(old));
        }
        bb_text_cache_.push_back({std::move(key), tex, bb_text_frame_});
    }
    float texW = 0, texH = 0;
    SDL_GetTextureSize(tex, &texW, &texH);
    float drawX = static_cast<float>(x) - (centerX ? texW * 0.5f : 0.0f);
    float drawY = static_cast<float>(y) - (centerY ? texH * 0.5f : 0.0f);
    SDL_FRect dst = { drawX, drawY, texW, texH };
    SDL_RenderTexture(bb_renderer_, tex, nullptr, &dst);
#else
    (void)x; (void)y; (void)s; (void)centerX; (void)centerY;
#endif
}

// ---- Text(x, y, s [, centerX [, centerY]]) ----
//
// Renders text using TTF (if active font is a loaded TTF) or the built-in
// 8×8 bitmap glyph array.  Safe no-op when no renderer is available.
//   centerX=1 : x is the horizontal centre of the rendered string
//   centerY=1 : y is the vertical centre of the rendered string

void bb_Text(int x, int y, const bbString& s,
                    int centerX, int centerY) {
    if (!bb_buf_is_screen_(bb_active_buffer_)) {
        if (!s.empty()) bb_canvas_text_(x, y, s, centerX, centerY);
        return;
    }
    if (!bb_renderer_ || s.empty()) return;
    bb_front_mark_(bb_active_buffer_);
#ifdef BB_HAS_SDL3_TTF
    if (bb_font_active_().ttf) {
        bb_Text_ttf_(x, y, s, centerX, centerY);
        return;
    }
#endif
    // Built-in 8×8 bitmap glyph path
    const int charW  = 8;
    const int charH  = 8;
    const int totalW = static_cast<int>(s.size()) * charW;
    int drawX = x - (centerX ? totalW / 2 : 0);
    int drawY = y - (centerY ? charH  / 2 : 0);
    SDL_SetRenderDrawColor(bb_renderer_, bb_draw_r_, bb_draw_g_, bb_draw_b_, 255);
    for (int ci = 0; ci < static_cast<int>(s.size()); ++ci) {
        unsigned char ch = static_cast<unsigned char>(s[ci]);
        if (ch > 127) ch = static_cast<unsigned char>('?');
        const uint8_t* glyph = bb_font8x8_[ch];
        for (int row = 0; row < charH; ++row) {
            const uint8_t bits = glyph[row];
            for (int col = 0; col < charW; ++col) {
                if (bits & (1u << col)) {
                    SDL_RenderPoint(bb_renderer_,
                                   static_cast<float>(drawX + ci * charW + col),
                                   static_cast<float>(drawY + row));
                }
            }
        }
    }
}

#endif // BLITZNEXT_BB_GRAPHICS2D_H
