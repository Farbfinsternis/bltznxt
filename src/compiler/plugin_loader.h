#ifndef BLITZNEXT_PLUGIN_LOADER_H
#define BLITZNEXT_PLUGIN_LOADER_H

// ---- Plugin-Lader (PLUGINS.md) ----------------------------------------------
//
// Laedt eine Plugin-Bibliothek, ruft bltz_plugin_entry und prueft, was
// zurueckkommt. Haengt an nichts von der Laufzeit: blitzcc (beschreiben, PL2)
// und das laufende Programm (bb_plugin.h) benutzen denselben Lader, damit
// beide dieselben Regeln pruefen.
//
// Alles hier liest die Strukturen des Plugins nur bis zu ihrem `size`-Feld:
// ein Plugin, das gegen einen aelteren Header gebaut wurde, hat kuerzere
// Strukturen, und die fehlenden Felder gelten als nicht gesetzt (Regel 3).

#include "bltznxt_plugin.h"

#include <cctype>
#include <cstddef>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <string>
#include <vector>


namespace bltzplug {

// Dateiendung der Bibliothek: <name>.dll, <name>.so, <name>.dylib
#if defined(_WIN32)
inline constexpr const char *kLibSuffix = ".dll";
#elif defined(__APPLE__)
inline constexpr const char *kLibSuffix = ".dylib";
#else
inline constexpr const char *kLibSuffix = ".so";
#endif

// ---- Signaturen ------------------------------------------------------------

struct Param {
  std::string name;
  char        type = '%';   // '%', '#', '$'
  bool        optional = false;
  std::string def;          // Vorgabe als Text; leer = 0, 0.0, ""
};

struct Command {
  std::string        name;
  std::string        ret;      // "", "%", "#", "$"
  std::string        params;   // wie vom Plugin angegeben
  std::string        help;
  std::vector<Param> plist;
  bltz_fn            fn = nullptr;
  size_t             required = 0;   // Zahl der Pflichtparameter
};

struct Constant {
  std::string name;
  char        type = '%';   // '%', '#', '$'
  int32_t     ival = 0;
  float       fval = 0.0f;
  std::string sval;         // UTF-8 wie vom Plugin
};

inline bool iequal(const std::string &a, const std::string &b) {
  if (a.size() != b.size()) return false;
  for (size_t i = 0; i < a.size(); ++i)
    if (std::tolower((unsigned char)a[i]) != std::tolower((unsigned char)b[i])) return false;
  return true;
}

inline bool istarts(const std::string &s, const std::string &prefix) {
  return s.size() >= prefix.size() && iequal(s.substr(0, prefix.size()), prefix);
}

inline bool isIdent(const std::string &s) {
  if (s.empty() || !(std::isalpha((unsigned char)s[0]) || s[0] == '_')) return false;
  for (char c : s)
    if (!(std::isalnum((unsigned char)c) || c == '_')) return false;
  return true;
}

// UTF-8 -> Windows-1252, wie die Laufzeit Strings aus Plugins wandelt
// (Entscheidung 3). Zeichen ohne Platz in 1252 werden '?'; ungueltiges
// UTF-8 bleibt Byte fuer Byte.
inline std::string utf8To1252(const std::string &s) {
  static const unsigned short hi[32] = {
    0x20AC, 0, 0x201A, 0x0192, 0x201E, 0x2026, 0x2020, 0x2021, 0x02C6, 0x2030, 0x0160, 0x2039,
    0x0152, 0, 0x017D, 0, 0, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014,
    0x02DC, 0x2122, 0x0161, 0x203A, 0x0153, 0, 0x017E, 0x0178};
  std::string out;
  for (size_t i = 0; i < s.size();) {
    const unsigned char c = (unsigned char)s[i];
    long cp; size_t n;
    if (c < 0x80) { cp = c; n = 1; }
    else if ((c & 0xE0) == 0xC0) { cp = c & 0x1F; n = 2; }
    else if ((c & 0xF0) == 0xE0) { cp = c & 0x0F; n = 3; }
    else if ((c & 0xF8) == 0xF0) { cp = c & 0x07; n = 4; }
    else return s;
    if (i + n > s.size()) return s;
    for (size_t k = 1; k < n; ++k) {
      if (((unsigned char)s[i + k] & 0xC0) != 0x80) return s;
      cp = (cp << 6) | ((unsigned char)s[i + k] & 0x3F);
    }
    i += n;
    if (cp < 0x80 || (cp >= 0xA0 && cp <= 0xFF)) { out += (char)cp; continue; }
    int k = 0;
    while (k < 32 && hi[k] != cp) ++k;
    out += k < 32 ? (char)(0x80 + k) : '?';
  }
  return out;
}

// "name$,unlock%=1,scale#?" -> Parameterliste. false + Meldung bei Fehlern.
// Ohne Typkuerzel gilt '%' wie in Blitz.
inline bool parseParams(const std::string &spec, std::vector<Param> &out, std::string &err) {
  out.clear();
  if (spec.empty()) return true;
  size_t pos = 0;
  bool sawOptional = false;
  while (pos <= spec.size()) {
    size_t comma = spec.find(',', pos);
    std::string item = spec.substr(pos, comma == std::string::npos ? std::string::npos : comma - pos);
    // Leerzeichen am Rand
    while (!item.empty() && item.front() == ' ') item.erase(item.begin());
    while (!item.empty() && item.back() == ' ') item.pop_back();
    Param p;
    size_t eq = item.find('=');
    std::string head = eq == std::string::npos ? item : item.substr(0, eq);
    if (eq != std::string::npos) { p.optional = true; p.def = item.substr(eq + 1); }
    if (!head.empty() && head.back() == '?') { p.optional = true; head.pop_back(); }
    if (!head.empty() && (head.back() == '%' || head.back() == '#' || head.back() == '$')) {
      p.type = head.back();
      head.pop_back();
    }
    if (!isIdent(head)) { err = "bad parameter \"" + item + "\""; return false; }
    p.name = head;
    if (p.optional) sawOptional = true;
    else if (sawOptional) { err = "parameter \"" + head + "\" follows an optional one"; return false; }
    if (p.optional && p.type != '$' && !p.def.empty()) {
      char *end = nullptr;
      std::strtod(p.def.c_str(), &end);
      if (!end || *end) { err = "bad default \"" + p.def + "\" for \"" + head + "\""; return false; }
    }
    if (p.type == '$' && p.def.size() >= 2 && p.def.front() == '"' && p.def.back() == '"')
      p.def = p.def.substr(1, p.def.size() - 2);
    out.push_back(p);
    if (comma == std::string::npos) break;
    pos = comma + 1;
  }
  return true;
}

// ---- Bibliothek ------------------------------------------------------------
//
// Nur angekuendigt; die Definitionen stehen in plugin_loader_os.h, weil sie
// windows.h brauchen (siehe dort). Wer loadPlugin benutzt, bindet beide ein.

inline void *osOpenLibrary(const std::filesystem::path &file, std::string &err);
inline void *osSymbol(void *lib, const char *name);
// Ordner des laufenden Programms
inline std::filesystem::path exeDir();

// ---- Beschreibung pruefen ----------------------------------------------------

// Mindestgroessen: bis einschliesslich des letzten Feldes, das es seit ABI 0
// gibt. Spaetere Felder kommen dahinter und duerfen fehlen.
inline constexpr size_t kMinPlugin  = offsetof(bltz_plugin, ship_files) + sizeof(void *);
inline constexpr size_t kMinCommand = offsetof(bltz_command, fn) + sizeof(bltz_fn);
inline constexpr size_t kMinHooks   = offsetof(bltz_hooks, unload) + sizeof(void (*)(void));
// Konstanten kamen nach der ersten Vorschau dazu (PL6): eine Beschreibung,
// die vorher endet, hat keine
inline constexpr size_t kWithConstants = offsetof(bltz_plugin, constants) + sizeof(void *);
inline constexpr size_t kMinConstant   = offsetof(bltz_constant, string_value) + sizeof(void *);

struct Plugin {
  std::string              name, version, prefix;
  uint32_t                 abi = 0;
  std::vector<Command>     commands;
  std::vector<Constant>    constants;
  std::vector<std::string> shipFiles;
  void (*load)(void)   = nullptr;
  void (*frame)(void)  = nullptr;
  void (*unload)(void) = nullptr;
};

// Darf ein Host mit ABI `host` ein Plugin mit ABI `plugin` laden? Die
// Vorschau (0) passt nur zu sich selbst; ab 1 laeuft jedes Plugin auf jedem
// Host mit gleicher oder neuerer ABI.
inline bool abiCompatible(uint32_t host, uint32_t plugin) {
  if (plugin == 0 || host == 0) return plugin == host;
  return plugin <= host;
}

// Liest und prueft, was bltz_plugin_entry geliefert hat. `expectName` ist
// der Name, unter dem das Plugin gefunden wurde (Ordner/Datei).
inline bool readPlugin(const bltz_plugin *p, const std::string &expectName, Plugin &out,
                       std::string &err) {
  if (!p) { err = "the plugin refused to load"; return false; }
  if (p->size < sizeof(uint32_t) * 2) { err = "invalid plugin description"; return false; }
  if (!abiCompatible(BLTZ_PLUGIN_ABI, p->abi)) {
    err = "built for plugin ABI " + std::to_string(p->abi) + ", this BLTZNXT has ABI " +
          std::to_string(BLTZ_PLUGIN_ABI);
    if (p->abi == 0) err += " (preview plugins must be rebuilt)";
    return false;
  }
  if (p->size < kMinPlugin) { err = "invalid plugin description (too small)"; return false; }
  out = Plugin();
  out.abi     = p->abi;
  out.name    = p->name ? p->name : "";
  out.version = p->version ? p->version : "";
  out.prefix  = p->prefix ? p->prefix : "";
  if (!iequal(out.name, expectName)) {
    err = "calls itself \"" + out.name + "\", expected \"" + expectName + "\"";
    return false;
  }
  if (!isIdent(out.prefix) || out.prefix.size() < 2) {
    err = "invalid prefix \"" + out.prefix + "\"";
    return false;
  }
  if (p->command_count && (!p->commands || p->command_size < kMinCommand)) {
    err = "invalid command table";
    return false;
  }
  const char *base = reinterpret_cast<const char *>(p->commands);
  for (uint32_t i = 0; i < p->command_count; ++i) {
    const auto *c = reinterpret_cast<const bltz_command *>(base + (size_t)i * p->command_size);
    Command cmd;
    cmd.name   = c->name ? c->name : "";
    cmd.ret    = c->ret ? c->ret : "";
    cmd.params = c->params ? c->params : "";
    cmd.help   = c->help ? c->help : "";
    cmd.fn     = c->fn;
    if (!isIdent(cmd.name)) { err = "invalid command name \"" + cmd.name + "\""; return false; }
    if (!istarts(cmd.name, out.prefix) || cmd.name.size() == out.prefix.size()) {
      err = "command \"" + cmd.name + "\" does not start with the prefix \"" + out.prefix + "\"";
      return false;
    }
    if (!(cmd.ret.empty() || cmd.ret == "%" || cmd.ret == "#" || cmd.ret == "$")) {
      err = "command \"" + cmd.name + "\": invalid return type \"" + cmd.ret + "\"";
      return false;
    }
    std::string perr;
    if (!parseParams(cmd.params, cmd.plist, perr)) {
      err = "command \"" + cmd.name + "\": " + perr;
      return false;
    }
    for (const auto &q : cmd.plist) if (!q.optional) ++cmd.required;
    if (!cmd.fn) { err = "command \"" + cmd.name + "\" has no function"; return false; }
    for (const auto &other : out.commands)
      if (iequal(other.name, cmd.name)) { err = "command \"" + cmd.name + "\" twice"; return false; }
    out.commands.push_back(std::move(cmd));
  }
  if (p->size >= kWithConstants && p->constant_count) {
    if (!p->constants || p->constant_size < kMinConstant) { err = "invalid constant table"; return false; }
    const char *cbase = reinterpret_cast<const char *>(p->constants);
    for (uint32_t i = 0; i < p->constant_count; ++i) {
      const auto *k = reinterpret_cast<const bltz_constant *>(cbase + (size_t)i * p->constant_size);
      Constant c;
      c.name = k->name ? k->name : "";
      const std::string type = k->type ? k->type : "";
      if (!isIdent(c.name)) { err = "invalid constant name \"" + c.name + "\""; return false; }
      if (!istarts(c.name, out.prefix) || c.name.size() == out.prefix.size()) {
        err = "constant \"" + c.name + "\" does not start with the prefix \"" + out.prefix + "\"";
        return false;
      }
      if (type != "%" && type != "#" && type != "$") {
        err = "constant \"" + c.name + "\": invalid type \"" + type + "\"";
        return false;
      }
      c.type = type[0];
      c.ival = k->int_value;
      c.fval = k->float_value;
      if (c.type == '$') {
        if (!k->string_value) { err = "constant \"" + c.name + "\" has no string value"; return false; }
        c.sval = k->string_value;
      }
      for (const auto &cmd : out.commands)
        if (iequal(cmd.name, c.name)) { err = "\"" + c.name + "\" is both a command and a constant"; return false; }
      for (const auto &other : out.constants)
        if (iequal(other.name, c.name)) { err = "constant \"" + c.name + "\" twice"; return false; }
      out.constants.push_back(std::move(c));
    }
  }
  if (p->hooks) {
    if (p->hooks->size < kMinHooks) { err = "invalid hooks"; return false; }
    out.load   = p->hooks->load;
    out.frame  = p->hooks->frame;
    out.unload = p->hooks->unload;
  }
  // Zusatzdateien: nur blanke Dateinamen aus dem eigenen Ordner - blitzcc
  // kopiert sie neben das Programm und darf dabei nirgends sonst hin greifen
  if (p->ship_files)
    for (const char *const *f = p->ship_files; *f; ++f) {
      const std::string s = *f;
      if (s.empty() || s == "." || s == ".." || s.find_first_of("/\\:") != std::string::npos) {
        err = "invalid file name in ship_files: \"" + s + "\"";
        return false;
      }
      // Die SDL-Bibliotheken legt blitzcc selbst neben das Programm; ein
      // Plugin darf sie nicht durch eigene ersetzen (PL9)
      if (istarts(s, "sdl3") || istarts(s, "libsdl3")) {
        err = "ship_files must not name \"" + s + "\" - BLTZNXT puts its own SDL next to the program";
        return false;
      }
      out.shipFiles.push_back(s);
    }
  return true;
}

// Laedt `dir/<name><suffix>`, ruft den Einstieg im Modus `mode` und prueft
// die Beschreibung. Die Bibliothek bleibt geladen (wird nie entladen).
inline bool loadPlugin(const std::filesystem::path &dir, const std::string &name,
                       const bltz_host *host, Plugin &out, std::string &err) {
  const std::filesystem::path file = dir / (name + kLibSuffix);
  std::error_code ec;
  if (!std::filesystem::exists(file, ec)) {
    err = "not found (looked for " + file.u8string() + ")";
    return false;
  }
  std::string lerr;
  void *lib = osOpenLibrary(file, lerr);
  if (!lib) { err = "cannot load " + file.u8string() + ": " + lerr; return false; }
  auto entry = reinterpret_cast<bltz_entry_fn>(osSymbol(lib, "bltz_plugin_entry"));
  if (!entry) { err = file.u8string() + " is not a BLTZNXT plugin (no bltz_plugin_entry)"; return false; }
  return readPlugin(entry(host), name, out, err);
}

} // namespace bltzplug

#endif // BLITZNEXT_PLUGIN_LOADER_H
