#ifndef BLITZNEXT_BB_PLUGIN_H
#define BLITZNEXT_BB_PLUGIN_H

// ---- Plugins im laufenden Programm (PLUGINS.md) -----------------------------
//
// Der erzeugte Code meldet jeden benutzten Plugin-Befehl schon bei der
// statischen Initialisierung an (bb_plugin_slot_, nur ein Eintrag in einer
// Liste, kein Laden). bb_plugin_start_() am Anfang von main() laedt dann alle
// benutzten Plugins aus dem Ordner des Programms, prueft jeden Befehl gegen
// die Signatur, mit der das Programm uebersetzt wurde, und ruft die
// load-Hooks. Ein fehlendes Plugin oder ein geaenderter Befehl faellt so beim
// Start auf, nicht mitten im Spiel.
//
// Aufrufe gehen ueber bb_plugin_call_*_(slot, args...): Argumente in den
// deklarierten Typ wandeln, fehlende optionale mit ihrer Vorgabe fuellen,
// Strings nach UTF-8, Funktion rufen, Fehler melden, Ergebnis zurueck nach
// Windows-1252.
//
// Nur der Hauptthread ruft hier hinein (Regel 6).

#include "bb_string.h"
#include "bb_system.h"   // bb_RuntimeError
#include "bb_path.h"     // bb_utf8_
#include "bb_bank.h"     // bltz.bank
#include "plugin_loader.h"
#include "plugin_loader_os.h"

#include <cstdlib>
#include <deque>
#include <unordered_map>
#include <iostream>
#include <string>
#include <vector>

// Der Aufrufrahmen. Fuer das Plugin undurchsichtig (bltz_call), deshalb hier
// frei aenderbar, ohne die ABI zu beruehren.
struct bltz_call {
  struct Val {
    char        type;
    int32_t     i;
    float       f;
    std::string s;   // UTF-8
  };
  const bltzplug::Command *cmd = nullptr;
  Val       args[16];
  int       argc = 0;
  char      retType = 0;
  int32_t   retInt = 0;
  float     retFloat = 0.0f;
  std::string retStr;     // UTF-8
  bool      failed = false;
  std::string errMsg;     // UTF-8
};

// Das native Fenster (bb_sdl.h); haengt an SDL, deshalb hier nur angekuendigt
inline void *bb_window_native_(const char **system, void **display);
inline void bb_plugin_frame_();

// ---- Zeichensatz an der Grenze (Entscheidung 3: UTF-8) ----

inline bbString bb_plugin_from_utf8_(const std::string &u) {
#ifdef _WIN32
  return bb_narrow_from_(bb_wide_from_(u, CP_UTF8), CP_ACP);
#else
  return bb_ansi_from_utf8_(u);
#endif
}

// ---- Zustand ----

struct bb_plugin_slot_info_ {
  std::string plugin, name, ret, params;   // wie beim Uebersetzen bekannt
  const bltzplug::Command *cmd = nullptr;  // nach bb_plugin_start_
};

struct bb_plugin_state_ {
  std::vector<bb_plugin_slot_info_> slots;
  std::deque<bltzplug::Plugin>      plugins;   // geladen, in Ladereihenfolge (deque: Zeiger bleiben gueltig)
  bool started = false;
  bool unloaded = false;
};

inline bb_plugin_state_ &bb_plugin_state_get_() {
  static bb_plugin_state_ s;   // Funktions-static: sicher bei statischer Initialisierung
  return s;
}

// ---- Host-Seite von bltz.core v1 ----

namespace bb_plugin_core_ {

inline const bltz_call::Val *arg(bltz_call *c, int32_t i) {
  return (c && i >= 0 && i < c->argc) ? &c->args[i] : nullptr;
}
inline int32_t argInt(bltz_call *c, int32_t i) {
  const auto *v = arg(c, i);
  return v ? v->i : 0;
}
inline float argFloat(bltz_call *c, int32_t i) {
  const auto *v = arg(c, i);
  return v ? v->f : 0.0f;
}
inline const char *argString(bltz_call *c, int32_t i, int32_t *len) {
  const auto *v = arg(c, i);
  if (len) *len = v ? (int32_t)v->s.size() : 0;
  return v ? v->s.c_str() : "";
}
inline void returnInt(bltz_call *c, int32_t v) {
  if (c) { c->retInt = v; c->retFloat = (float)v; }
}
inline void returnFloat(bltz_call *c, float v) {
  if (c) { c->retFloat = v; c->retInt = bb_ToInt(v); }
}
inline void returnString(bltz_call *c, const char *s, int32_t len) {
  if (!c) return;
  if (!s) c->retStr.clear();
  else if (len < 0) c->retStr = s;
  else c->retStr.assign(s, (size_t)len);
}
inline void error(bltz_call *c, const char *msg) {
  if (!c || c->failed) return;   // die erste Meldung zaehlt
  c->failed = true;
  c->errMsg = msg ? msg : "";
}
inline void log(const char *msg) {
  bb_DebugLog(bb_plugin_from_utf8_(msg ? msg : ""));   // derselbe Weg wie DebugLog
}
inline const char *version() {
#ifdef BB_VERSION
  return BB_VERSION;
#else
  return "0.9.0";
#endif
}
inline const char *platform() {
#if defined(_WIN32)
  return "windows";
#elif defined(__APPLE__)
  return "macos";
#else
  return "linux";
#endif
}

inline const bltz_core_v1 kCoreV1 = {
  sizeof(bltz_core_v1),
  argInt, argFloat, argString,
  returnInt, returnFloat, returnString,
  error, log, version, platform,
};

// ---- bltz.bank v1 ----

inline uint8_t *bankAccess(bltz_call *c, int32_t handle, int32_t *size) {
  static uint8_t empty = 0;   // gueltiger Zeiger fuer eine leere Bank
  auto *b = bb_bank_get_(handle);
  if (!b) {
    if (size) *size = 0;
    error(c, "Bank does not exist");
    return nullptr;
  }
  if (size) *size = (int32_t)b->size();
  return b->empty() ? &empty : b->data();
}
inline int32_t bankCreate(bltz_call *, int32_t size) {
  return bb_CreateBank(size < 0 ? 0 : size);
}

inline const bltz_bank_v1 kBankV1 = {sizeof(bltz_bank_v1), bankAccess, bankCreate};

// ---- bltz.handle v1 ----
//
// Eigene Nummern fuer alle Plugins zusammen, damit ein Handle nie fuer zwei
// Objekte steht; die Art wird bei jedem Zugriff geprueft.

struct HandleEntry {
  std::string kind;
  void       *object;
};

inline std::unordered_map<int32_t, HandleEntry> &handles() {
  static std::unordered_map<int32_t, HandleEntry> h;
  return h;
}
inline int32_t &nextHandle() {
  static int32_t n = 1;
  return n;
}

inline int32_t handleCreate(bltz_call *c, const char *kind, void *object) {
  if (!kind || !*kind || !object) {
    error(c, "invalid plugin handle (no kind or no object)");
    return 0;
  }
  int32_t h = nextHandle()++;
  if (nextHandle() <= 0) nextHandle() = 1;   // nach 2^31 Handles wieder vorn
  handles()[h] = {kind, object};
  return h;
}

inline HandleEntry *handleLookup(bltz_call *c, const char *kind, int32_t handle) {
  const std::string k = kind ? kind : "";
  auto it = handles().find(handle);
  if (it == handles().end()) {
    error(c, (k + " does not exist").c_str());
    return nullptr;
  }
  if (it->second.kind != k) {
    error(c, (k + " does not exist (the handle is a " + it->second.kind + ")").c_str());
    return nullptr;
  }
  return &it->second;
}

inline void *handleGet(bltz_call *c, const char *kind, int32_t handle) {
  auto *e = handleLookup(c, kind, handle);
  return e ? e->object : nullptr;
}
inline void *handleRelease(bltz_call *c, const char *kind, int32_t handle) {
  auto *e = handleLookup(c, kind, handle);
  if (!e) return nullptr;
  void *obj = e->object;
  handles().erase(handle);
  return obj;
}
inline void *handleFind(const char *kind, int32_t handle) {
  auto it = handles().find(handle);
  if (it == handles().end() || !kind || it->second.kind != kind) return nullptr;
  return it->second.object;
}

inline const bltz_handle_v1 kHandleV1 = {
  sizeof(bltz_handle_v1), handleCreate, handleGet, handleRelease, handleFind,
};

// ---- bltz.window v1 ----

inline void *windowNative(const char **system, void **display) {
  const char *sys = "";
  void *disp = nullptr;
  void *w = bb_window_native_(&sys, &disp);
  if (system) *system = sys;
  if (display) *display = disp;
  return w;
}

inline const bltz_window_v1 kWindowV1 = {sizeof(bltz_window_v1), windowNative};

inline const void *getInterface(const char *name, uint32_t version) {
  if (!name) return nullptr;
  if (std::strcmp(name, BLTZ_CORE) == 0 && version == 1) return &kCoreV1;
  if (std::strcmp(name, BLTZ_BANK) == 0 && version == 1) return &kBankV1;
  if (std::strcmp(name, BLTZ_HANDLE) == 0 && version == 1) return &kHandleV1;
  if (std::strcmp(name, BLTZ_WINDOW) == 0 && version == 1) return &kWindowV1;
  return nullptr;
}

inline const bltz_host kHostRun = {
  sizeof(bltz_host), BLTZ_PLUGIN_ABI, BLTZ_RUN, getInterface,
};

} // namespace bb_plugin_core_

// ---- Anmelden, Starten, Beenden ----

// Statische Anmeldung eines benutzten Befehls; liefert die Platznummer.
inline int bb_plugin_slot_(const char *plugin, const char *name, const char *ret,
                           const char *params) {
  auto &st = bb_plugin_state_get_();
  st.slots.push_back({plugin, name, ret, params, nullptr});
  return (int)st.slots.size() - 1;
}

inline void bb_plugin_unload_all_() {
  auto &st = bb_plugin_state_get_();
  if (st.unloaded) return;
  st.unloaded = true;
  bb_plugin_frame_hook_ = nullptr;
  // umgekehrte Ladereihenfolge
  for (auto it = st.plugins.rbegin(); it != st.plugins.rend(); ++it)
    if (it->unload) it->unload();
}

inline void bb_plugin_fail_(const std::string &utf8) {
  bb_RuntimeError(bb_plugin_from_utf8_(utf8));
}

// Ordner, in dem die Plugins gesucht werden: der des Programms.
// BLTZNXT_PLUGIN_DIR ersetzt ihn (Tests, blitzcc beim Ausfuehren ohne -o).
inline std::filesystem::path bb_plugin_dir_() {
  if (const char *d = std::getenv("BLTZNXT_PLUGIN_DIR"); d && *d)
    return std::filesystem::u8path(d);
  return bltzplug::exeDir();
}

inline void bb_plugin_start_() {
  auto &st = bb_plugin_state_get_();
  if (st.started) return;
  st.started = true;
  const auto dir = bb_plugin_dir_();
  for (auto &slot : st.slots) {
    // Plugin laden, falls noch nicht geschehen
    bltzplug::Plugin *pl = nullptr;
    for (auto &p : st.plugins)
      if (bltzplug::iequal(p.name, slot.plugin)) { pl = &p; break; }
    if (!pl) {
      bltzplug::Plugin loaded;
      std::string err;
      if (!bltzplug::loadPlugin(dir, slot.plugin, &bb_plugin_core_::kHostRun, loaded, err))
        bb_plugin_fail_("plugin \"" + slot.plugin + "\": " + err);
      st.plugins.push_back(std::move(loaded));
      pl = &st.plugins.back();
    }
    // Befehl suchen und gegen die uebersetzte Signatur pruefen
    const bltzplug::Command *cmd = nullptr;
    for (const auto &c : pl->commands)
      if (bltzplug::iequal(c.name, slot.name)) { cmd = &c; break; }
    if (!cmd)
      bb_plugin_fail_("plugin \"" + slot.plugin + "\" " + pl->version + " has no command " +
                      slot.name + " (rebuild the program or use a matching plugin)");
    if (cmd->ret != slot.ret || cmd->params != slot.params)
      bb_plugin_fail_("plugin \"" + slot.plugin + "\" " + pl->version + ": command " + slot.name +
                      " has changed (rebuild the program)");
    slot.cmd = cmd;
  }
  std::atexit(bb_plugin_unload_all_);
  for (auto &p : st.plugins)
    if (p.load) p.load();
  // Den Takt nur einhaengen, wenn ihn jemand braucht (bb_system.h)
  for (auto &p : st.plugins)
    if (p.frame) { bb_plugin_frame_hook_ = bb_plugin_frame_; break; }
}

// Takt je Bild und beim Warten (Flip, Delay, WaitKey ...)
inline void bb_plugin_frame_() {
  auto &st = bb_plugin_state_get_();
  if (st.unloaded) return;
  for (auto &p : st.plugins)
    if (p.frame) p.frame();
}

// ---- Aufruf ----

inline void bb_plugin_put_(bltz_call::Val &v, char type, int x) {
  v.type = type;
  if (type == '$') v.s = std::to_string(x);
  else if (type == '#') { v.f = (float)x; v.i = x; }
  else { v.i = x; v.f = (float)x; }
}
inline void bb_plugin_put_(bltz_call::Val &v, char type, double x) {
  v.type = type;
  if (type == '$') v.s = bb_utf8_(bb_Str(x));
  else if (type == '#') { v.f = (float)x; v.i = bb_ToInt(x); }
  else { v.i = bb_ToInt(x); v.f = (float)v.i; }
}
inline void bb_plugin_put_(bltz_call::Val &v, char type, float x) {
  bb_plugin_put_(v, type, (double)x);
}
inline void bb_plugin_put_(bltz_call::Val &v, char type, const bbString &x) {
  v.type = type;
  if (type == '$') v.s = bb_utf8_(x);
  else if (type == '#') { v.f = bb_ToFloat(x); v.i = bb_ToInt(v.f); }
  else { v.i = bb_ToInt(x); v.f = (float)v.i; }
}
inline void bb_plugin_put_(bltz_call::Val &v, char type, const char *x) {
  bb_plugin_put_(v, type, bbString(x ? x : ""));
}

inline void bb_plugin_put_default_(bltz_call::Val &v, const bltzplug::Param &p) {
  v.type = p.type;
  if (p.type == '$') v.s = p.def;   // Vorgabe steht schon in UTF-8 im Plugin
  else if (p.type == '#') { v.f = p.def.empty() ? 0.0f : (float)std::strtod(p.def.c_str(), nullptr); v.i = bb_ToInt(v.f); }
  else { v.i = p.def.empty() ? 0 : (int)std::strtol(p.def.c_str(), nullptr, 10); v.f = (float)v.i; }
}

template <class... A>
inline void bb_plugin_invoke_(int slot, bltz_call &c, A &&...a) {
  auto &st = bb_plugin_state_get_();
  if (!st.started) bb_plugin_start_();
  const auto *cmd = (slot >= 0 && slot < (int)st.slots.size()) ? st.slots[slot].cmd : nullptr;
  if (!cmd) bb_plugin_fail_("internal error: plugin command not bound");
  c.cmd = cmd;
  const size_t given = sizeof...(A);
  if (given < cmd->required || given > cmd->plist.size() || cmd->plist.size() > 16)
    bb_plugin_fail_(cmd->name + ": wrong number of parameters");
  size_t i = 0;
  ((bb_plugin_put_(c.args[i], cmd->plist[i].type, std::forward<A>(a)), ++i), ...);
  for (; i < cmd->plist.size(); ++i) bb_plugin_put_default_(c.args[i], cmd->plist[i]);
  c.argc = (int)cmd->plist.size();
  cmd->fn(&c);
  if (c.failed) bb_plugin_fail_(c.errMsg);
}

template <class... A>
inline void bb_plugin_call_void_(int slot, A &&...a) {
  bltz_call c;
  bb_plugin_invoke_(slot, c, std::forward<A>(a)...);
}
template <class... A>
inline int bb_plugin_call_int_(int slot, A &&...a) {
  bltz_call c;
  bb_plugin_invoke_(slot, c, std::forward<A>(a)...);
  return c.retInt;
}
template <class... A>
inline float bb_plugin_call_float_(int slot, A &&...a) {
  bltz_call c;
  bb_plugin_invoke_(slot, c, std::forward<A>(a)...);
  return c.retFloat;
}
template <class... A>
inline bbString bb_plugin_call_str_(int slot, A &&...a) {
  bltz_call c;
  bb_plugin_invoke_(slot, c, std::forward<A>(a)...);
  return bb_plugin_from_utf8_(c.retStr);
}

#endif // BLITZNEXT_BB_PLUGIN_H
