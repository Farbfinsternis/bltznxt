#ifndef BLITZNEXT_PLUGIN_CHECK_H
#define BLITZNEXT_PLUGIN_CHECK_H

// ---- Plugins pruefen und auflisten (PLUGINS.md, PL6) ------------------------
//
//   blitzcc -plugin-check <ordner|bibliothek>
//       laedt ein Plugin im Beschreibungsmodus, zeigt Befehle, Konstanten,
//       Hooks und Zusatzdateien und meldet Verstoesse. Dazu die
//       Abhaengigkeiten der Bibliothek: welche fehlt, welche im Ordner liegt,
//       aber nicht in ship_files steht (dann fehlt sie neben dem Programm).
//       Beim Steam-Versuch hing ein Plugin an libwinpthread-1.dll, und das
//       System sagte nur "Das angegebene Modul wurde nicht gefunden".
//   blitzcc -plugin-list [quelle.bb]
//       alle gefundenen Plugins als JSON, fuer die IDE (Kurzhilfe,
//       Konstanten).
//
// Die Abhaengigkeiten liest blitzcc selbst aus der Datei (PE-Importtabelle
// bzw. DT_NEEDED im ELF), ohne sie zu laden: so laesst sich auch eine
// Bibliothek untersuchen, die nicht ladbar ist.
//
// Braucht windows.h bzw. dlfcn.h ueber plugin_loader_os.h; blitzcc bindet
// diesen Header deshalb nach host.h ein.

#include "plugin_loader_os.h"
#include "plugins.h"

#include <cstdio>
#include <fstream>
#include <functional>
#include <iostream>
#include <optional>
#include <set>
#include <sstream>

namespace bltzcheck {

namespace fs = std::filesystem;
using bltzplug::dependencies;
using bltzplug::mingwRuntime;
using bltzplug::systemLibrary;

struct Report {
  int errors = 0, warnings = 0;
  void error(const std::string &s)   { std::cout << "  error: " << s << "\n"; ++errors; }
  void warning(const std::string &s) { std::cout << "  warning: " << s << "\n"; ++warnings; }
  void line(const std::string &s)    { std::cout << "  " << s << "\n"; }
};

inline bool inShipFiles(const std::vector<std::string> &ship, const std::string &name) {
  for (const auto &s : ship) if (bltzplug::iequal(s, name)) return true;
  return false;
}

// Abhaengigkeiten von `file`, rekursiv fuer die, die im Plugin-Ordner liegen
inline void checkDependencies(const fs::path &file, const fs::path &dir,
                              const std::vector<std::string> &ship, std::set<std::string> &seen,
                              Report &r, bool shipKnown) {
  auto deps = dependencies(file);
  if (!deps) { r.warning("cannot read the dependencies of " + file.filename().u8string()); return; }
  for (const auto &d : *deps) {
    std::string lo = d;
    for (auto &c : lo) c = (char)std::tolower((unsigned char)c);
    if (!seen.insert(lo).second) continue;
    std::error_code ec;
    const fs::path local = dir / fs::u8path(d);
    if (fs::exists(local, ec)) {
      if (!bltzplug::findsNeighbours(file))
        r.error(file.filename().u8string() + " does not find " + d +
                " next to itself - link it with -Wl,-rpath,'$ORIGIN'");
      else if (shipKnown && !inShipFiles(ship, d))
        r.error(d + " is in the plugin folder but not in ship_files: it will be missing next to "
                "the program");
      else
        r.line("needs " + d + " (in the plugin folder)");
      checkDependencies(local, dir, ship, seen, r, shipKnown);
    } else if (systemLibrary(d)) {
      r.line("needs " + d + " (system)");
    } else {
      std::string msg = d + " is missing: not in the plugin folder and not a system library";
      if (mingwRuntime(d)) msg += " - link the plugin with -static";
      else msg += " - put it into the plugin folder and name it in ship_files";
      r.error(msg);
    }
  }
}

inline std::string typeName(char t) { return t == '#' ? "float" : t == '$' ? "string" : "int"; }

inline std::string constValue(const bltzplug::Constant &k) {
  if (k.type == '$') return "\"" + k.sval + "\"";
  if (k.type == '#') {
    char buf[48];
    std::snprintf(buf, sizeof(buf), "%.9g", (double)k.fval);
    return buf;
  }
  return std::to_string(k.ival);
}

// blitzcc -plugin-check <ordner|bibliothek>; Rueckgabe 0 ohne Fehler
inline int check(const std::string &arg, const std::function<bool(const std::string &)> &isKeyword,
                 const std::function<size_t(const std::string &)> &builtinsWithPrefix) {
  std::error_code ec;
  fs::path p = fs::u8path(arg);
  fs::path dir, file;
  std::string name;
  Report r;
  if (fs::is_directory(p, ec)) {
    dir  = fs::absolute(p, ec);
    name = dir.filename().u8string();
    if (name.empty()) { dir = dir.parent_path(); name = dir.filename().u8string(); }
    file = dir / (name + bltzplug::kLibSuffix);
  } else {
    file = fs::absolute(p, ec);
    dir  = file.parent_path();
    name = file.stem().u8string();
  }
  std::cout << "plugin \"" << name << "\": " << file.u8string() << "\n";
  if (!fs::exists(file, ec)) {
    r.error("no library " + file.filename().u8string() + " in " + dir.u8string());
    std::cout << "1 error\n";
    return 1;
  }
  if (!bltzplug::iequal(dir.filename().u8string(), name))
    r.warning("blitzcc looks for plugins/" + name + "/" + name + bltzplug::kLibSuffix +
              " - the folder should be named \"" + name + "\"");

  bltzplug::Plugin info;
  std::string err;
  const bool loaded = bltzplug::loadPlugin(dir, name, &bltzdescribe::kHost, info, err);
  if (!loaded) {
    r.error(err);
  } else {
    r.line("version " + (info.version.empty() ? std::string("(none)") : info.version) +
           ", prefix " + info.prefix + ", plugin ABI " + std::to_string(info.abi) +
           (info.abi == 0 ? " (preview: rebuild it for ABI 1)" : ""));
    if (size_t n = builtinsWithPrefix(info.prefix))
      r.warning("the prefix \"" + info.prefix + "\" starts " + std::to_string(n) +
                " built-in command(s); choose a prefix of your own");
    r.line("commands: " + std::to_string(info.commands.size()));
    for (const auto &c : info.commands) {
      r.line("  " + c.name + c.ret + "(" + c.params + ")" + (c.help.empty() ? "" : "  - " + c.help));
      if (canonicalCommand(c.name))
        r.error("command \"" + c.name + "\" has the same name as a built-in command");
      if (isKeyword(c.name)) r.error("command \"" + c.name + "\" is a keyword of the language");
      if (c.help.empty()) r.warning("command \"" + c.name + "\" has no help text");
    }
    r.line("constants: " + std::to_string(info.constants.size()));
    for (const auto &k : info.constants) {
      r.line("  " + k.name + std::string(1, k.type) + " = " + constValue(k));
      if (canonicalCommand(k.name))
        r.error("constant \"" + k.name + "\" has the same name as a built-in command");
      if (isKeyword(k.name)) r.error("constant \"" + k.name + "\" is a keyword of the language");
      if (k.type == '$' && bltzplug::utf8To1252(k.sval).find('?') != std::string::npos &&
          k.sval.find('?') == std::string::npos)
        r.warning("constant \"" + k.name + "\" has characters outside Windows-1252; programs see '?'");
    }
    std::string hooks;
    if (info.load)   hooks += "load ";
    if (info.frame)  hooks += "frame ";
    if (info.unload) hooks += "unload ";
    if (!hooks.empty()) hooks.pop_back();
    r.line("hooks: " + (hooks.empty() ? std::string("none") : hooks));
    for (const auto &f : info.shipFiles) {
      if (fs::exists(dir / fs::u8path(f), ec)) r.line("ships " + f);
      else r.error("ship_files names " + f + ", which is not in the plugin folder");
    }
  }
  std::set<std::string> seen;
  checkDependencies(file, dir, info.shipFiles, seen, r, loaded);

  std::cout << (r.errors ? std::to_string(r.errors) + " error(s)" : std::string("OK"));
  if (r.warnings) std::cout << ", " << r.warnings << " warning(s)";
  std::cout << "\n";
  return r.errors ? 1 : 0;
}

// ---- -plugin-list ----------------------------------------------------------

inline std::string json(const std::string &s) {
  std::string o = "\"";
  for (unsigned char c : s) {
    switch (c) {
      case '"':  o += "\\\""; break;
      case '\\': o += "\\\\"; break;
      case '\n': o += "\\n"; break;
      case '\r': o += "\\r"; break;
      case '\t': o += "\\t"; break;
      default:
        if (c < 0x20) { char b[8]; std::snprintf(b, sizeof(b), "\\u%04x", c); o += b; }
        else o += (char)c;
    }
  }
  return o + "\"";
}

// Die Plugins der Registry als JSON (UTF-8), eine Zeile
inline void list(const PluginRegistry &reg) {
  std::ostringstream o;
  o << "{\"plugins\":[";
  bool firstP = true;
  for (const auto &p : reg.plugins()) {
    if (!firstP) o << ",";
    firstP = false;
    o << "{\"name\":" << json(p.info.name) << ",\"version\":" << json(p.info.version)
      << ",\"prefix\":" << json(p.info.prefix) << ",\"abi\":" << p.info.abi
      << ",\"dir\":" << json(p.dir.u8string()) << ",\"commands\":[";
    bool first = true;
    for (const auto &c : p.info.commands) {
      if (!first) o << ",";
      first = false;
      const auto *ref = reg.find(c.name);
      o << "{\"name\":" << json(c.name) << ",\"ret\":" << json(c.ret) << ",\"params\":"
        << json(PluginRegistry::tableParams(c)) << ",\"help\":" << json(c.help)
        << ",\"conflict\":" << json(ref && ref->plugin == p.info.name ? ref->conflict : "") << "}";
    }
    o << "],\"constants\":[";
    first = true;
    for (const auto &k : p.info.constants) {
      if (!first) o << ",";
      first = false;
      o << "{\"name\":" << json(k.name) << ",\"type\":" << json(std::string(1, k.type))
        << ",\"value\":" << json(constValue(k)) << "}";
    }
    o << "]}";
  }
  o << "],\"warnings\":[";
  bool firstW = true;
  for (const auto &w : reg.warnings()) {
    if (!firstW) o << ",";
    firstW = false;
    o << json(w);
  }
  o << "]}\n";
  std::cout << o.str();
}

} // namespace bltzcheck

#endif // BLITZNEXT_PLUGIN_CHECK_H
