#ifndef BLITZNEXT_PLUGIN_TRUST_H
#define BLITZNEXT_PLUGIN_TRUST_H

// ---- Freigabe von Plugins aus einem Projekt (PLUGINS.md, PL9) ---------------
//
// Ein Plugin ist ein Programm mit allen Rechten des Benutzers. Seit PL8 laeuft
// sein Code nie beim Bearbeiten oder Uebersetzen, wohl aber, sobald ein
// Programm startet, das es benutzt. Ein Plugin-Ordner, der mit einem fremden
// Projekt kommt (ZIP aus einem Forum), liefe also beim ersten F5 - ohne dass
// jemand die Bibliothek je angesehen hat.
//
// Deshalb benutzt blitzcc ein Plugin aus `plugins/` neben der Quelldatei nur,
// wenn es auf diesem Rechner freigegeben ist. Die Freigabe gilt genau den
// Dateien, die neben das Programm kommen und dort laufen: ihr Fingerabdruck
// ist der SHA-256 ueber die Hashes der Bibliothek und der Zusatzdateien. Ein
// neu gebautes oder ausgetauschtes Plugin braucht also eine neue Freigabe.
//
// Plugins im `plugins/`-Ordner von BLTZNXT gelten als freigegeben: dorthin
// legt sie der Nutzer selbst.
//
// Freigeben:
//   blitzcc -trust-plugin <ordner>        (liest nur, laedt nichts)
//   blitzcc -plugin-check --write <ordner> (der Autor; fuehrt den Code ohnehin aus)
//   die IDE fragt beim Ausfuehren nach
// Zuruecknehmen: blitzcc -untrust-plugin <ordner>
//
// Die Liste liegt in %APPDATA%\BLTZNXT\trusted_plugins.json bzw.
// $XDG_CONFIG_HOME/bltznxt/trusted_plugins.json (~/.config/...).
// BLTZNXT_TRUST_FILE ersetzt den Ort (Tests, Paketpruefung).

#include "plugin_loader.h"
#include "sha256.h"
#include "nlohmann/json.hpp"

#include <algorithm>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

namespace bltztrust {

namespace fs = std::filesystem;

inline constexpr int kFormat = 1;

// Ort der Liste; leer, wenn es keinen gibt (dann ist nichts freigegeben)
inline fs::path trustFile() {
#ifdef _WIN32
  if (const wchar_t *f = _wgetenv(L"BLTZNXT_TRUST_FILE"); f && *f) return fs::path(f);
  if (const wchar_t *a = _wgetenv(L"APPDATA"); a && *a)
    return fs::path(a) / L"BLTZNXT" / L"trusted_plugins.json";
  return {};
#else
  if (const char *f = std::getenv("BLTZNXT_TRUST_FILE"); f && *f) return fs::u8path(f);
  if (const char *x = std::getenv("XDG_CONFIG_HOME"); x && *x)
    return fs::u8path(x) / "bltznxt" / "trusted_plugins.json";
  if (const char *h = std::getenv("HOME"); h && *h)
    return fs::u8path(h) / ".config" / "bltznxt" / "trusted_plugins.json";
  return {};
#endif
}

// Fingerabdruck der Dateien, die neben das Programm kommen: Bibliothek dieses
// Systems und Zusatzdateien. Leer, wenn die Bibliothek nicht lesbar ist.
inline std::string fingerprint(const fs::path &dir, const std::string &name,
                               const std::vector<std::string> &shipFiles) {
  const std::string lib = name + bltzplug::kLibSuffix;
  const std::string libSha = bltzsha::fileHex(dir / lib);
  if (libSha.empty()) return "";
  std::string text = "bltzplug-trust 1\n" + lib + " " + libSha + "\n";
  std::vector<std::string> ship = shipFiles;
  std::sort(ship.begin(), ship.end());
  for (const auto &f : ship) {
    const std::string sha = bltzsha::fileHex(dir / fs::u8path(f));
    text += f + " " + (sha.empty() ? std::string("-") : sha) + "\n";
  }
  bltzsha::Sha256 s;
  s.update(text.data(), text.size());
  return s.hex();
}

struct Entry {
  std::string name, version, fingerprint, dir;
};

// Liest die Liste. Fehlt die Datei, ist sie leer (kein Fehler). Eine kaputte
// Datei gibt false: dann ist nichts freigegeben, und Schreiben verweigert,
// damit sie nicht still verloren geht.
inline bool load(std::vector<Entry> &out, std::string &err) {
  out.clear();
  const fs::path file = trustFile();
  std::error_code ec;
  if (file.empty() || !fs::exists(file, ec)) return true;
  std::ifstream in(file, std::ios::binary);
  if (!in) { err = "cannot read " + file.u8string(); return false; }
  std::ostringstream ss;
  ss << in.rdbuf();
  const auto j = nlohmann::json::parse(ss.str(), nullptr, /*allow_exceptions=*/false);
  const std::string bad = file.u8string() + " is damaged - fix or delete it";
  if (j.is_discarded() || !j.is_object() || !j.contains("plugins") || !j["plugins"].is_array()) {
    err = bad;
    return false;
  }
  for (const auto &e : j["plugins"]) {
    if (!e.is_object()) { err = bad; return false; }
    Entry t;
    auto str = [&e](const char *k) {
      auto it = e.find(k);
      return it != e.end() && it->is_string() ? it->get<std::string>() : std::string();
    };
    t.name = str("name");
    t.version = str("version");
    t.fingerprint = str("fingerprint");
    t.dir = str("dir");
    if (t.name.empty() || t.fingerprint.size() != 64) { err = bad; return false; }
    out.push_back(std::move(t));
  }
  return true;
}

inline bool save(const std::vector<Entry> &list, std::string &err) {
  const fs::path file = trustFile();
  if (file.empty()) { err = "no place for the list of trusted plugins (APPDATA/HOME not set)"; return false; }
  std::error_code ec;
  fs::create_directories(file.parent_path(), ec);
  nlohmann::ordered_json j;
  j["bltznxt_trusted_plugins"] = kFormat;
  auto arr = nlohmann::ordered_json::array();
  for (const auto &e : list)
    arr.push_back({{"name", e.name}, {"version", e.version}, {"fingerprint", e.fingerprint}, {"dir", e.dir}});
  j["plugins"] = arr;
  // Erst daneben schreiben, dann umbenennen: ein Abbruch laesst keine halbe Liste
  fs::path tmp = file;
  tmp += ".tmp";
  {
    std::ofstream out(tmp, std::ios::binary | std::ios::trunc);
    if (!out) { err = "cannot write " + tmp.u8string(); return false; }
    out << j.dump(2, ' ', false, nlohmann::ordered_json::error_handler_t::replace) << "\n";
    if (!out) { err = "cannot write " + tmp.u8string(); return false; }
  }
  fs::rename(tmp, file, ec);
  if (ec) {
    fs::remove(file, ec);
    ec.clear();
    fs::rename(tmp, file, ec);
    if (ec) { err = "cannot write " + file.u8string() + ": " + ec.message(); return false; }
  }
  return true;
}

inline bool contains(const std::vector<Entry> &list, const std::string &name, const std::string &fp) {
  if (fp.empty()) return false;
  for (const auto &e : list)
    if (bltzplug::iequal(e.name, name) && e.fingerprint == fp) return true;
  return false;
}

// Nimmt ein Plugin in die Liste auf (ein Eintrag mit demselben Fingerabdruck
// wird ersetzt). `changed`: es war noch nicht drin.
inline bool add(const Entry &entry, bool &changed, std::string &err) {
  std::vector<Entry> list;
  if (!load(list, err)) return false;
  changed = !contains(list, entry.name, entry.fingerprint);
  for (auto it = list.begin(); it != list.end();)
    it = bltzplug::iequal(it->name, entry.name) && it->fingerprint == entry.fingerprint ? list.erase(it) : it + 1;
  list.push_back(entry);
  return save(list, err);
}

// Streicht alle Eintraege mit diesem Namen und Fingerabdruck; `removed` zaehlt sie
inline bool remove(const std::string &name, const std::string &fp, int &removed, std::string &err) {
  std::vector<Entry> list;
  if (!load(list, err)) return false;
  removed = 0;
  for (auto it = list.begin(); it != list.end();) {
    if (bltzplug::iequal(it->name, name) && it->fingerprint == fp) { it = list.erase(it); ++removed; }
    else ++it;
  }
  return removed == 0 || save(list, err);
}

} // namespace bltztrust

#endif // BLITZNEXT_PLUGIN_TRUST_H
