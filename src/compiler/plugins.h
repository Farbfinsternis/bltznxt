#ifndef BLITZNEXT_PLUGINS_H
#define BLITZNEXT_PLUGINS_H

// ---- Plugins beim Uebersetzen (PLUGINS.md, PL2) -----------------------------
//
// blitzcc sucht vor der Pruefung alle Plugins, liest ihre Beschreibungsdatei
// <name>.bltzplug (plugin_manifest.h) und merkt sich ihre Befehle. Pruefung
// (checkCalls, semant.h), Emitter und das Kopieren neben die EXE fragen dann
// hier nach.
//
// Hier wird keine Plugin-Bibliothek geladen (PL8): Plugin-Code laeuft erst
// im Programm, das ihn benutzt. Laden darf nur -plugin-check (plugin_check.h),
// das der Autor eines Plugins ausdruecklich aufruft.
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
//
// Ein Plugin neben der Quelldatei muss freigegeben sein (plugin_trust.h,
// PL9), sonst ist jeder Aufruf eines seiner Befehle ein Fehler. Seine
// Befehle bleiben bekannt - die IDE vervollstaendigt sie, und die Meldung
// sagt, wie man es freigibt. Ueberdeckt es ein installiertes Plugin gleichen
// Namens, gibt es eine Warnung.

#include "commands.h"
#include "lexer.h"   // toLower
#include "plugin_manifest.h"
#include "plugin_trust.h"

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
  bool                  local = false;     // neben der Quelldatei, nicht von BLTZNXT
  bool                  trusted = true;    // installiert oder freigegeben (PL9)
  std::string           fingerprint;       // nur bei local
  bool                  reported = false;  // "nicht freigegeben" schon gemeldet
};

// Ein Ordner, in dem Plugins gesucht werden
struct PluginRoot {
  std::filesystem::path path;
  bool                  local = false;   // der des Projekts (neben der Quelldatei)
};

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
  void scan(const std::vector<PluginRoot> &roots) {
    namespace fs = std::filesystem;
    // Die Freigaben einmal lesen; eine kaputte Liste gibt nichts frei
    std::vector<bltztrust::Entry> trust;
    bool trustRead = false;
    for (const auto &r : roots) {
      const fs::path &root = r.path;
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
        // Ein Ordner ohne Bibliothek fuer diese Plattform ist kein Fehler
        // (z.B. ein Plugin, das es nur fuer Windows gibt)
        if (!fs::exists(dir / (name + bltzplug::kLibSuffix), ec)) continue;
        if (const FoundPlugin *first = plugin(name)) {
          // Das Projekt bringt ein Plugin mit, das auch installiert ist: das
          // des Projekts gilt - sichtbar, damit es keins still ersetzt
          if (first->local && !r.local)
            warnings_.push_back("plugin \"" + first->info.name + "\" next to the source (" +
                                first->dir.u8string() + ") is used instead of the installed one (" +
                                dir.u8string() + ")");
          continue;
        }
        FoundPlugin fp;
        fp.dir = dir;
        std::string err;
        if (!bltzplug::readManifest(dir, name, fp.info, err)) {
          warnings_.push_back("plugin \"" + name + "\" ignored: " + err);
          continue;
        }
        if (r.local) {
          if (!trustRead) {
            trustRead = true;
            std::string terr;
            if (!bltztrust::load(trust, terr)) warnings_.push_back(terr);
          }
          fp.local = true;
          fp.fingerprint = bltztrust::fingerprint(dir, name, fp.info.shipFiles);
          fp.trusted = bltztrust::contains(trust, fp.info.name, fp.fingerprint);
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
  const FoundPlugin *plugin(const std::string &name) const {
    for (const auto &p : plugins_)
      if (bltzplug::iequal(p.info.name, name)) return &p;
    return nullptr;
  }

  // Die Meldung fuer den ersten Aufruf eines nicht freigegebenen Plugins;
  // leer, wenn es freigegeben ist oder schon gemeldet wurde (eine Meldung je
  // Plugin, nicht je Aufruf)
  std::string untrustedError(const std::string &pluginName) {
    FoundPlugin *p = plugin(pluginName);
    if (!p || p->trusted || p->reported) return "";
    p->reported = true;
    return untrustedText(*p);
  }

  static std::string untrustedText(const FoundPlugin &p) {
    const std::string dir = std::filesystem::path(p.dir).make_preferred().u8string();
    return "plugin \"" + p.info.name + "\" next to the source is not trusted on this computer (" + dir +
           ") - a plugin is a program with all your rights; if you know where it comes from, allow "
           "it with: blitzcc -trust-plugin \"" + dir + "\"";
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
