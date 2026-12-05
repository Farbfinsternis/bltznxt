#ifndef BLITZNEXT_PLUGIN_MANIFEST_H
#define BLITZNEXT_PLUGIN_MANIFEST_H

// ---- Beschreibungsdatei eines Plugins (PLUGINS.md, PL8) ---------------------
//
// Plugin-Code laeuft erst, wenn das Programm startet, das ihn benutzt - nie
// beim Bearbeiten oder Uebersetzen. blitzcc und die IDE lesen deshalb nicht
// die Bibliothek, sondern `plugins/<name>/<name>.bltzplug`: Befehle,
// Konstanten, Hooks und Zusatzdateien als JSON, dazu der SHA-256 jeder
// Bibliothek, aus der die Datei entstand.
//
// Geschrieben wird sie vom Autor des Plugins mit
//     blitzcc -plugin-check --write plugins/<name>
// (das laedt die Bibliothek einmal auf seinem Rechner). Passt der Hash nicht
// mehr zur Bibliothek, wird das Plugin mit einer Warnung uebergangen.
//
// Der Inhalt wird so streng geprueft wie die Beschreibung aus der Bibliothek:
// readManifest baut daraus eine bltz_plugin im Speicher und gibt sie an
// readPlugin. Eine Beschreibungsdatei, die etwas anderes behauptet als die
// Bibliothek, faellt spaetestens beim Start auf - die Laufzeit vergleicht die
// Signaturen der benutzten Befehle mit dem, was uebersetzt wurde.
//
// Die Bibliotheken fuer mehrere Systeme koennen in einem Ordner liegen
// (<name>.dll und <name>.so): jede hat ihren eigenen Hash in "libraries".
//
// Seit PL9 stehen auch die Hashes der Zusatzdateien (ship_files) darin, unter
// "files": blitzcc kopiert sie neben das Programm, und dort laufen sie mit.
// Eine ausgetauschte steam_api64.dll faellt so genauso auf wie eine
// ausgetauschte Bibliothek.

#include "plugin_loader.h"
#include "sha256.h"
#include "nlohmann/json.hpp"

#include <algorithm>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

namespace bltzplug {

inline constexpr const char *kManifestSuffix = ".bltzplug";
inline constexpr int         kManifestFormat = 1;
inline constexpr std::uintmax_t kManifestMax = 4u << 20;   // 4 MiB

inline std::filesystem::path manifestFile(const std::filesystem::path &dir, const std::string &name) {
  return dir / (name + kManifestSuffix);
}

inline std::string libraryName(const std::string &name) { return name + kLibSuffix; }

// Die Beschreibung ohne Hashes, in fester Reihenfolge: daran erkennt
// -plugin-check, ob die Datei noch zur Bibliothek passt
inline nlohmann::ordered_json manifestDescription(const Plugin &p) {
  nlohmann::ordered_json j;
  j["bltzplug"] = kManifestFormat;
  j["name"]     = p.name;
  j["version"]  = p.version;
  j["prefix"]   = p.prefix;
  j["abi"]      = p.abi;
  auto cmds = nlohmann::ordered_json::array();
  for (const auto &c : p.commands)
    cmds.push_back({{"name", c.name}, {"ret", c.ret}, {"params", c.params}, {"help", c.help}});
  j["commands"] = cmds;
  auto consts = nlohmann::ordered_json::array();
  for (const auto &k : p.constants) {
    nlohmann::ordered_json e = {{"name", k.name}, {"type", std::string(1, k.type)}};
    if (k.type == '$') e["value"] = k.sval;
    else if (k.type == '#') e["value"] = (double)k.fval;
    else e["value"] = k.ival;
    consts.push_back(e);
  }
  j["constants"] = consts;
  auto hooks = nlohmann::ordered_json::array();
  if (p.load) hooks.push_back("load");
  if (p.frame) hooks.push_back("frame");
  if (p.unload) hooks.push_back("unload");
  j["hooks"]      = hooks;
  j["ship_files"] = p.shipFiles;
  return j;
}

// Die Hashes der Zusatzdateien, die im Ordner liegen (eine fehlende meldet
// -plugin-check, beim Uebersetzen scheitert dann das Kopieren)
inline nlohmann::ordered_json shipHashes(const std::filesystem::path &dir,
                                         const std::vector<std::string> &ship) {
  nlohmann::ordered_json files = nlohmann::ordered_json::object();
  std::error_code ec;
  for (const auto &f : ship) {
    const auto path = dir / std::filesystem::u8path(f);
    if (!std::filesystem::exists(path, ec)) continue;
    const std::string sha = bltzsha::fileHex(path);
    if (!sha.empty()) files[f] = sha;
  }
  return files;
}

// Datei lesen und als JSON zerlegen; false + Meldung, wenn das nicht geht
inline bool parseManifestFile(const std::filesystem::path &file, nlohmann::ordered_json &out,
                              std::string &err) {
  std::error_code ec;
  const auto size = std::filesystem::file_size(file, ec);
  if (ec) { err = "cannot read " + file.filename().u8string(); return false; }
  if (size > kManifestMax) { err = file.filename().u8string() + " is too large"; return false; }
  std::ifstream in(file, std::ios::binary);
  if (!in) { err = "cannot read " + file.filename().u8string(); return false; }
  std::ostringstream ss;
  ss << in.rdbuf();
  out = nlohmann::ordered_json::parse(ss.str(), nullptr, /*allow_exceptions=*/false);
  if (out.is_discarded() || !out.is_object()) {
    err = file.filename().u8string() + " is not a valid plugin description";
    return false;
  }
  return true;
}

namespace detail {
inline void stubFn(bltz_call *) {}
inline void stubHook() {}

inline bool getString(const nlohmann::ordered_json &o, const char *key, std::string &out, bool required) {
  auto it = o.find(key);
  if (it == o.end()) { out.clear(); return !required; }
  if (!it->is_string()) return false;
  out = it->get<std::string>();
  return true;
}
} // namespace detail

// Liest `dir/<name>.bltzplug` und prueft sie wie die Beschreibung einer
// Bibliothek. Die Bibliothek fuer dieses System muss dabei sein und zum Hash
// passen. Funktionszeiger in `out` zeigen auf leere Platzhalter des Hosts:
// blitzcc ruft sie nie auf, sie markieren nur, dass es etwas gibt.
inline bool readManifest(const std::filesystem::path &dir, const std::string &name, Plugin &out,
                         std::string &err) {
  namespace fs = std::filesystem;
  using detail::getString;
  const fs::path file = manifestFile(dir, name);
  const std::string lib = libraryName(name);
  const std::string fix = " - the plugin's author creates it with: blitzcc -plugin-check --write " +
                          dir.u8string();
  std::error_code ec;
  if (!fs::exists(file, ec)) { err = "no " + file.filename().u8string() + fix; return false; }
  nlohmann::ordered_json j;
  if (!parseManifestFile(file, j, err)) return false;
  const std::string bad = file.filename().u8string() + " is not a valid plugin description";
  try {
    auto fmt = j.find("bltzplug");
    if (fmt == j.end() || !fmt->is_number_integer()) { err = bad; return false; }
    if (fmt->get<int64_t>() != kManifestFormat) {
      err = file.filename().u8string() + " has format " + std::to_string(fmt->get<int64_t>()) +
            ", this BLTZNXT reads format " + std::to_string(kManifestFormat);
      return false;
    }
    // Erst der Hash: eine veraltete Datei ist der haeufige Fall, und dann
    // zaehlt nicht, was sonst darin steht
    auto libs = j.find("libraries");
    if (libs == j.end() || !libs->is_object()) { err = bad; return false; }
    auto entry = libs->find(lib);
    if (entry == libs->end()) {
      err = file.filename().u8string() + " does not cover " + lib +
            " - run blitzcc -plugin-check --write " + dir.u8string() + " on this system";
      return false;
    }
    if (!entry->is_string()) { err = bad; return false; }
    const std::string have = bltzsha::fileHex(dir / lib);
    if (have.empty()) { err = "cannot read " + lib; return false; }
    if (have != entry->get<std::string>()) {
      err = lib + " has changed since " + file.filename().u8string() +
            " was written - run blitzcc -plugin-check --write " + dir.u8string();
      return false;
    }

    // Die Beschreibung als bltz_plugin im Speicher, damit readPlugin dieselben
    // Regeln prueft wie bei einer Bibliothek
    std::string pname, pversion, pprefix;
    if (!getString(j, "name", pname, true) || !getString(j, "version", pversion, false) ||
        !getString(j, "prefix", pprefix, true)) { err = bad; return false; }
    auto abi = j.find("abi");
    if (abi == j.end() || !abi->is_number_unsigned()) { err = bad; return false; }

    struct CmdText { std::string name, ret, params, help; };
    std::vector<CmdText> cmdText;
    if (auto c = j.find("commands"); c != j.end()) {
      if (!c->is_array()) { err = bad; return false; }
      for (const auto &e : *c) {
        if (!e.is_object()) { err = bad; return false; }
        CmdText t;
        if (!getString(e, "name", t.name, true) || !getString(e, "ret", t.ret, false) ||
            !getString(e, "params", t.params, false) || !getString(e, "help", t.help, false)) {
          err = bad; return false;
        }
        cmdText.push_back(std::move(t));
      }
    }
    struct ConstText { std::string name, type, sval; int32_t ival = 0; float fval = 0; };
    std::vector<ConstText> constText;
    if (auto c = j.find("constants"); c != j.end()) {
      if (!c->is_array()) { err = bad; return false; }
      for (const auto &e : *c) {
        if (!e.is_object()) { err = bad; return false; }
        ConstText t;
        if (!getString(e, "name", t.name, true) || !getString(e, "type", t.type, true)) { err = bad; return false; }
        auto v = e.find("value");
        if (v == e.end()) { err = bad; return false; }
        if (t.type == "$") {
          if (!v->is_string()) { err = bad; return false; }
          t.sval = v->get<std::string>();
        } else if (t.type == "#") {
          if (!v->is_number()) { err = bad; return false; }
          t.fval = (float)v->get<double>();
        } else {
          if (!v->is_number_integer()) { err = bad; return false; }
          const int64_t n = v->get<int64_t>();
          if (n < INT32_MIN || n > INT32_MAX) { err = bad; return false; }
          t.ival = (int32_t)n;
        }
        constText.push_back(std::move(t));
      }
    }
    bltz_hooks hooks{};
    bool anyHook = false;
    if (auto h = j.find("hooks"); h != j.end()) {
      if (!h->is_array()) { err = bad; return false; }
      for (const auto &e : *h) {
        if (!e.is_string()) { err = bad; return false; }
        const std::string s = e.get<std::string>();
        if (s == "load") hooks.load = detail::stubHook;
        else if (s == "frame") hooks.frame = detail::stubHook;
        else if (s == "unload") hooks.unload = detail::stubHook;
        else { err = bad; return false; }
        anyHook = true;
      }
    }
    std::vector<std::string> ship;
    if (auto s = j.find("ship_files"); s != j.end()) {
      if (!s->is_array()) { err = bad; return false; }
      for (const auto &e : *s) {
        if (!e.is_string()) { err = bad; return false; }
        ship.push_back(e.get<std::string>());
      }
    }

    std::vector<bltz_command> cmds;
    for (const auto &t : cmdText)
      cmds.push_back({sizeof(bltz_command), t.name.c_str(), t.ret.c_str(), t.params.c_str(),
                      t.help.c_str(), detail::stubFn});
    std::vector<bltz_constant> consts;
    for (const auto &t : constText)
      consts.push_back({sizeof(bltz_constant), t.name.c_str(), t.type.c_str(), t.ival, t.fval,
                        t.type == "$" ? t.sval.c_str() : nullptr});
    std::vector<const char *> shipPtr;
    for (const auto &s : ship) shipPtr.push_back(s.c_str());
    shipPtr.push_back(nullptr);
    hooks.size = sizeof(bltz_hooks);

    bltz_plugin p{};
    p.size           = sizeof(bltz_plugin);
    p.abi            = (uint32_t)std::min<uint64_t>(abi->get<uint64_t>(), UINT32_MAX);
    p.name           = pname.c_str();
    p.version        = pversion.c_str();
    p.prefix         = pprefix.c_str();
    p.command_size   = sizeof(bltz_command);
    p.command_count  = (uint32_t)cmds.size();
    p.commands       = cmds.empty() ? nullptr : cmds.data();
    p.hooks          = anyHook ? &hooks : nullptr;
    p.ship_files     = shipPtr.data();
    p.constant_size  = sizeof(bltz_constant);
    p.constant_count = (uint32_t)consts.size();
    p.constants      = consts.empty() ? nullptr : consts.data();
    if (!readPlugin(&p, name, out, err)) {
      err = file.filename().u8string() + ": " + err;
      return false;
    }
    // Die Zusatzdateien kommen neben das Programm und laufen dort mit: ihr
    // Hash muss passen wie der der Bibliothek (PL9)
    auto files = j.find("files");
    if (files != j.end() && !files->is_object()) { err = bad; return false; }
    for (const auto &f : out.shipFiles) {
      const fs::path path = dir / fs::u8path(f);
      if (!fs::exists(path, ec)) continue;   // das Kopieren meldet es
      if (files == j.end() || !files->contains(f)) {
        err = file.filename().u8string() + " does not cover " + f +
              " - run blitzcc -plugin-check --write " + dir.u8string();
        return false;
      }
      const auto &h = (*files)[f];
      if (!h.is_string()) { err = bad; return false; }
      if (bltzsha::fileHex(path) != h.get<std::string>()) {
        err = f + " has changed since " + file.filename().u8string() +
              " was written - run blitzcc -plugin-check --write " + dir.u8string();
        return false;
      }
    }
    return true;
  } catch (const std::exception &) {
    err = bad;
    return false;
  }
}

// Schreibt `dir/<name>.bltzplug` fuer die geladene Beschreibung `p` und die
// Bibliothek dieses Systems. Hashes anderer Systeme bleiben stehen, solange
// die Beschreibung gleich ist und ihre Bibliothek noch daliegt; `note`
// meldet, wenn sie wegfallen.
inline bool writeManifest(const std::filesystem::path &dir, const std::string &name, const Plugin &p,
                          std::string &note, std::string &err) {
  namespace fs = std::filesystem;
  const std::string lib = libraryName(name);
  const fs::path file = manifestFile(dir, name);
  const std::string sha = bltzsha::fileHex(dir / lib);
  if (sha.empty()) { err = "cannot read " + lib; return false; }
  nlohmann::ordered_json j = manifestDescription(p);
  nlohmann::ordered_json libs = nlohmann::ordered_json::object();
  std::error_code ec;
  if (fs::exists(file, ec)) {
    nlohmann::ordered_json old;
    std::string perr;
    if (parseManifestFile(file, old, perr)) {
      auto oldLibs = old.contains("libraries") && old["libraries"].is_object()
                         ? old["libraries"] : nlohmann::ordered_json::object();
      old.erase("libraries");
      old.erase("files");
      std::vector<std::string> dropped;
      for (auto it = oldLibs.begin(); it != oldLibs.end(); ++it) {
        if (it.key() == lib || !it.value().is_string()) continue;
        if (old == j && fs::exists(dir / fs::u8path(it.key()), ec)) libs[it.key()] = it.value();
        else dropped.push_back(it.key());
      }
      for (const auto &d : dropped)
        note += (note.empty() ? "" : "; ") + d + " is no longer covered - run -plugin-check --write on its system";
    }
  }
  libs[lib] = sha;
  j["libraries"] = libs;
  j["files"] = shipHashes(dir, p.shipFiles);
  std::ofstream outFile(file, std::ios::binary | std::ios::trunc);
  if (!outFile) { err = "cannot write " + file.u8string(); return false; }
  outFile << j.dump(2, ' ', false, nlohmann::ordered_json::error_handler_t::replace) << "\n";
  if (!outFile) { err = "cannot write " + file.u8string(); return false; }
  return true;
}

// Stand der Beschreibungsdatei gegenueber der geladenen Bibliothek (fuer
// -plugin-check): 0 passt, 1 fehlt, 2 veraltet
inline int manifestState(const std::filesystem::path &dir, const std::string &name, const Plugin &p) {
  namespace fs = std::filesystem;
  const fs::path file = manifestFile(dir, name);
  std::error_code ec;
  if (!fs::exists(file, ec)) return 1;
  nlohmann::ordered_json j;
  std::string err;
  if (!parseManifestFile(file, j, err)) return 2;
  const std::string lib = libraryName(name);
  if (!j.contains("libraries") || !j["libraries"].is_object() || !j["libraries"].contains(lib) ||
      j["libraries"][lib] != bltzsha::fileHex(dir / lib))
    return 2;
  const auto files = j.contains("files") ? j["files"] : nlohmann::ordered_json::object();
  if (files != shipHashes(dir, p.shipFiles)) return 2;
  j.erase("libraries");
  j.erase("files");
  return j == manifestDescription(p) ? 0 : 2;
}

} // namespace bltzplug

#endif // BLITZNEXT_PLUGIN_MANIFEST_H
