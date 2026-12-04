#ifndef BLITZNEXT_PLUGINS_H
#define BLITZNEXT_PLUGINS_H

// ---- Plugins beim Uebersetzen (PLUGINS.md, PL2) -----------------------------
//
// blitzcc sucht vor der Pruefung alle Plugins, laedt jedes im Modus
// BLTZ_DESCRIBE und merkt sich seine Befehle. Pruefung (checkCalls, semant.h),
// Emitter und das Kopieren neben die EXE fragen dann hier nach.
//
// Gesucht wird in `plugins/` neben der Quelldatei (geht vor) und im
// `plugins/`-Ordner von BLTZNXT. Jedes Plugin ist ein Unterordner
// `<name>/` mit der Bibliothek `<name>.dll` / `<name>.so`.
//
// Ein kaputtes Plugin verhindert keine Uebersetzung: es wird mit einer
// Warnung uebergangen. Ein Befehl, der mit einem eingebauten oder dem eines
// anderen Plugins zusammenstoesst, ist erst ein Fehler, wenn das Programm ihn
// benutzt - ein installiertes Plugin soll kein Programm brechen, das es gar
// nicht verwendet.

#include "commands.h"
#include "lexer.h"   // toLower
#include "plugin_loader.h"

#include <algorithm>
#include <filesystem>
#include <string>
#include <unordered_map>
#include <vector>

struct PluginCmdRef {
  std::string       plugin;     // Name des Plugins
  bltzplug::Command cmd;
  std::string       table;      // Parameter im Format von commands.h ("a%,b#?")
  std::string       conflict;   // nicht leer: Zusammenstoss, Text fuer die Meldung
};

struct PluginConstRef {
  std::string        plugin;     // Name des Plugins
  bltzplug::Constant konst;
  std::string        conflict;   // nicht leer: Zusammenstoss, Text fuer die Meldung
};

struct FoundPlugin {
  bltzplug::Plugin      info;
  std::filesystem::path dir;    // Ordner des Plugins
  bool                  used = false;
};

// Die Host-Tabelle fuer BLTZ_DESCRIBE. Ein Plugin fragt beim Einstieg nach
// seinen Teilen und darf sich ablehnen, wenn einer fehlt; deshalb gibt es sie
// auch hier - nur tun die Funktionen nichts, denn im Beschreibungsmodus darf
// ein Plugin keine Befehle ausfuehren.
namespace bltzdescribe {
inline int32_t argInt(bltz_call *, int32_t) { return 0; }
inline float argFloat(bltz_call *, int32_t) { return 0.0f; }
inline const char *argString(bltz_call *, int32_t, int32_t *len) { if (len) *len = 0; return ""; }
inline void returnInt(bltz_call *, int32_t) {}
inline void returnFloat(bltz_call *, float) {}
inline void returnString(bltz_call *, const char *, int32_t) {}
inline void error(bltz_call *, const char *) {}
inline void log(const char *) {}
inline const char *version() { return "describe"; }
inline const char *platform() {
#if defined(_WIN32)
  return "windows";
#elif defined(__APPLE__)
  return "macos";
#else
  return "linux";
#endif
}
inline const bltz_core_v1 kCore = {
  sizeof(bltz_core_v1), argInt, argFloat, argString, returnInt, returnFloat, returnString,
  error, log, version, platform,
};
inline uint8_t *bankAccess(bltz_call *, int32_t, int32_t *size) { if (size) *size = 0; return nullptr; }
inline int32_t bankCreate(bltz_call *, int32_t) { return 0; }
inline const bltz_bank_v1 kBank = {sizeof(bltz_bank_v1), bankAccess, bankCreate};
inline int32_t handleCreate(bltz_call *, const char *, void *) { return 0; }
inline void *handleGet(bltz_call *, const char *, int32_t) { return nullptr; }
inline void *handleFind(const char *, int32_t) { return nullptr; }
inline const bltz_handle_v1 kHandle = {sizeof(bltz_handle_v1), handleCreate, handleGet, handleGet,
                                       handleFind};
inline void *windowNative(const char **system, void **display) {
  if (system) *system = "";
  if (display) *display = nullptr;
  return nullptr;
}
inline const bltz_window_v1 kWindow = {sizeof(bltz_window_v1), windowNative};

// Dieselben Teile wie im laufenden Programm (bb_plugin.h), damit ein Plugin
// sich beim Beschreiben nicht anders entscheidet als beim Laufen
inline const void *getInterface(const char *name, uint32_t version) {
  if (!name || version != 1) return nullptr;
  if (std::strcmp(name, BLTZ_CORE) == 0) return &kCore;
  if (std::strcmp(name, BLTZ_BANK) == 0) return &kBank;
  if (std::strcmp(name, BLTZ_HANDLE) == 0) return &kHandle;
  if (std::strcmp(name, BLTZ_WINDOW) == 0) return &kWindow;
  return nullptr;
}
inline const bltz_host kHost = {sizeof(bltz_host), BLTZ_PLUGIN_ABI, BLTZ_DESCRIBE, getInterface};
} // namespace bltzdescribe

class PluginRegistry {
public:
  void clear() {
    plugins_.clear();
    byLower_.clear();
    constByLower_.clear();
    warnings_.clear();
  }

  // Durchsucht die Ordner in dieser Reihenfolge; ein Plugin-Name, der schon
  // gefunden wurde, wird weiter hinten uebergangen.
  void scan(const std::vector<std::filesystem::path> &roots) {
    namespace fs = std::filesystem;
    for (const auto &root : roots) {
      std::error_code ec;
      if (root.empty() || !fs::is_directory(root, ec)) continue;
      std::vector<fs::path> dirs;
      for (const auto &e : fs::directory_iterator(root, ec)) {
        if (e.is_directory(ec)) { dirs.push_back(e.path()); continue; }
        // Eine Bibliothek direkt in plugins/ wird nicht geladen; ohne
        // Hinweis sucht man lange, warum ihre Befehle fehlen (PL5)
        if (e.path().extension().u8string() == bltzplug::kLibSuffix) {
          const std::string stem = e.path().stem().u8string();
          warnings_.push_back("\"" + e.path().filename().u8string() + "\" in " + root.u8string() +
                              " is not loaded - put it into plugins/" + stem + "/");
        }
      }
      std::sort(dirs.begin(), dirs.end());
      for (const auto &dir : dirs) {
        const std::string name = dir.filename().u8string();
        if (plugin(name)) continue;
        // Ein Ordner ohne Bibliothek fuer diese Plattform ist kein Fehler
        // (z.B. ein Plugin, das es nur fuer Windows gibt)
        if (!fs::exists(dir / (name + bltzplug::kLibSuffix), ec)) continue;
        FoundPlugin fp;
        fp.dir = dir;
        std::string err;
        if (!bltzplug::loadPlugin(dir, name, &bltzdescribe::kHost, fp.info, err)) {
          warnings_.push_back("plugin \"" + name + "\" ignored: " + err);
          continue;
        }
        plugins_.push_back(std::move(fp));
        addCommands(plugins_.back());
        addConstants(plugins_.back());
      }
    }
  }

  const PluginCmdRef *find(const std::string &name) const {
    auto it = byLower_.find(toLower(name));
    return it == byLower_.end() ? nullptr : &it->second;
  }

  const PluginConstRef *findConstant(const std::string &name) const {
    auto it = constByLower_.find(toLower(name));
    return it == constByLower_.end() ? nullptr : &it->second;
  }

  // Alle Konstanten in der Reihenfolge der Plugins und ihrer Tabellen
  std::vector<const PluginConstRef *> constants() const {
    std::vector<const PluginConstRef *> out;
    for (const auto &p : plugins_)
      for (const auto &c : p.info.constants)
        if (const auto *ref = findConstant(c.name); ref && ref->plugin == p.info.name) out.push_back(ref);
    return out;
  }

  FoundPlugin *plugin(const std::string &name) {
    for (auto &p : plugins_)
      if (bltzplug::iequal(p.info.name, name)) return &p;
    return nullptr;
  }

  void markUsed(const std::string &pluginName) {
    if (auto *p = plugin(pluginName)) p->used = true;
  }

  const std::vector<FoundPlugin> &plugins() const { return plugins_; }
  const std::vector<std::string> &warnings() const { return warnings_; }

  // Alle Befehle in der Reihenfolge der Plugins und ihrer Tabellen (-k, +k)
  std::vector<const PluginCmdRef *> commands() const {
    std::vector<const PluginCmdRef *> out;
    for (const auto &p : plugins_)
      for (const auto &c : p.info.commands)
        if (const auto *ref = find(c.name); ref && ref->plugin == p.info.name) out.push_back(ref);
    return out;
  }

  // "name$,unlock%=1" -> "name$,unlock%?" (Format von commands.h)
  static std::string tableParams(const bltzplug::Command &c) {
    std::string out;
    for (const auto &p : c.plist) {
      if (!out.empty()) out += ",";
      out += p.name;
      out += p.type;
      if (p.optional) out += "?";
    }
    return out;
  }

private:
  void addCommands(const FoundPlugin &fp) {
    for (const auto &c : fp.info.commands) {
      const std::string lo = toLower(c.name);
      PluginCmdRef ref{fp.info.name, c, tableParams(c), ""};
      if (canonicalCommand(c.name))
        ref.conflict = "'" + c.name + "' of plugin \"" + fp.info.name +
                       "\" has the same name as a built-in command";
      if (auto k = constByLower_.find(lo); k != constByLower_.end()) {
        const std::string msg = "'" + c.name + "' is a constant of plugin \"" + k->second.plugin +
                                "\" and a command of plugin \"" + fp.info.name + "\"";
        k->second.conflict = msg;
        ref.conflict = msg;
      }
      auto it = byLower_.find(lo);
      if (it != byLower_.end()) {
        const std::string msg = "'" + c.name + "' is a command of both plugin \"" +
                                it->second.plugin + "\" and plugin \"" + fp.info.name + "\"";
        it->second.conflict = msg;
        continue;   // der erste bleibt eingetragen, beide gelten als Zusammenstoss
      }
      byLower_.emplace(lo, std::move(ref));
    }
  }

  // Eine Konstante stoesst mit einem eingebauten Befehl, einem Befehl oder
  // einer Konstante eines anderen Plugins zusammen. Wie bei den Befehlen ist
  // das erst ein Fehler, wenn das Programm den Namen benutzt.
  void addConstants(const FoundPlugin &fp) {
    for (const auto &c : fp.info.constants) {
      const std::string lo = toLower(c.name);
      PluginConstRef ref{fp.info.name, c, ""};
      if (canonicalCommand(c.name))
        ref.conflict = "'" + c.name + "' of plugin \"" + fp.info.name +
                       "\" has the same name as a built-in command";
      if (auto cmd = byLower_.find(lo); cmd != byLower_.end()) {
        const std::string msg = "'" + c.name + "' is a command of plugin \"" + cmd->second.plugin +
                                "\" and a constant of plugin \"" + fp.info.name + "\"";
        cmd->second.conflict = msg;
        ref.conflict = msg;
      }
      auto it = constByLower_.find(lo);
      if (it != constByLower_.end()) {
        it->second.conflict = "'" + c.name + "' is a constant of both plugin \"" +
                              it->second.plugin + "\" and plugin \"" + fp.info.name + "\"";
        continue;
      }
      constByLower_.emplace(lo, std::move(ref));
    }
  }

  std::vector<FoundPlugin>                        plugins_;
  std::unordered_map<std::string, PluginCmdRef>   byLower_;
  std::unordered_map<std::string, PluginConstRef> constByLower_;
  std::vector<std::string>                      warnings_;
};

inline PluginRegistry &pluginRegistry() {
  static PluginRegistry r;
  return r;
}

#endif // BLITZNEXT_PLUGINS_H
