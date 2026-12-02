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
#include <cstring>
#include <filesystem>
#include <string>
#include <vector>

#ifdef _WIN32
  #ifndef WIN32_LEAN_AND_MEAN
    #define WIN32_LEAN_AND_MEAN
  #endif
  #include <windows.h>
#else
  #include <dlfcn.h>
  #include <unistd.h>
#endif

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

struct Library {
#ifdef _WIN32
  HMODULE handle = nullptr;
#else
  void *handle = nullptr;
#endif
  explicit operator bool() const { return handle != nullptr; }
};

inline std::string lastError() {
#ifdef _WIN32
  DWORD code = GetLastError();
  char *msg = nullptr;
  FormatMessageA(FORMAT_MESSAGE_ALLOCATE_BUFFER | FORMAT_MESSAGE_FROM_SYSTEM |
                     FORMAT_MESSAGE_IGNORE_INSERTS,
                 nullptr, code, 0, (LPSTR)&msg, 0, nullptr);
  std::string s = msg ? msg : ("error " + std::to_string(code));
  if (msg) LocalFree(msg);
  while (!s.empty() && (s.back() == '\n' || s.back() == '\r' || s.back() == ' ' || s.back() == '.'))
    s.pop_back();
  return s;
#else
  const char *e = dlerror();
  return e ? e : "unknown error";
#endif
}

// Laedt die Bibliothek. Abhaengigkeiten des Plugins (steam_api64.dll ...)
// werden in seinem eigenen Ordner gesucht, nicht im Arbeitsverzeichnis.
// Unter Linux sucht das Plugin sie selbst ueber seinen rpath ($ORIGIN).
inline Library openLibrary(const std::filesystem::path &file, std::string &err) {
  Library lib;
#ifdef _WIN32
  lib.handle = LoadLibraryExW(file.wstring().c_str(), nullptr,
                              LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR | LOAD_LIBRARY_SEARCH_DEFAULT_DIRS);
#else
  lib.handle = dlopen(file.c_str(), RTLD_NOW | RTLD_LOCAL);
#endif
  if (!lib) err = lastError();
  return lib;
}

inline void *symbol(const Library &lib, const char *name) {
#ifdef _WIN32
  return reinterpret_cast<void *>(GetProcAddress(lib.handle, name));
#else
  return dlsym(lib.handle, name);
#endif
}

// Ordner des laufenden Programms
inline std::filesystem::path exeDir() {
#ifdef _WIN32
  std::wstring buf(MAX_PATH, L'\0');
  for (;;) {
    DWORD n = GetModuleFileNameW(nullptr, buf.data(), (DWORD)buf.size());
    if (n == 0) return {};
    if (n < buf.size()) { buf.resize(n); break; }
    buf.resize(buf.size() * 2);
  }
  return std::filesystem::path(buf).parent_path();
#else
  std::error_code ec;
  auto self = std::filesystem::read_symlink("/proc/self/exe", ec);
  return ec ? std::filesystem::path() : self.parent_path();
#endif
}

// ---- Beschreibung pruefen ----------------------------------------------------

// Mindestgroessen: bis einschliesslich des letzten Feldes, das es seit ABI 0
// gibt. Spaetere Felder kommen dahinter und duerfen fehlen.
inline constexpr size_t kMinPlugin  = offsetof(bltz_plugin, ship_files) + sizeof(void *);
inline constexpr size_t kMinCommand = offsetof(bltz_command, fn) + sizeof(bltz_fn);
inline constexpr size_t kMinHooks   = offsetof(bltz_hooks, unload) + sizeof(void (*)(void));

struct Plugin {
  std::string              name, version, prefix;
  uint32_t                 abi = 0;
  std::vector<Command>     commands;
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
  if (p->hooks) {
    if (p->hooks->size < kMinHooks) { err = "invalid hooks"; return false; }
    out.load   = p->hooks->load;
    out.frame  = p->hooks->frame;
    out.unload = p->hooks->unload;
  }
  if (p->ship_files)
    for (const char *const *f = p->ship_files; *f; ++f) out.shipFiles.push_back(*f);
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
  Library lib = openLibrary(file, lerr);
  if (!lib) { err = "cannot load " + file.u8string() + ": " + lerr; return false; }
  auto entry = reinterpret_cast<bltz_entry_fn>(symbol(lib, "bltz_plugin_entry"));
  if (!entry) { err = file.u8string() + " is not a BLTZNXT plugin (no bltz_plugin_entry)"; return false; }
  return readPlugin(entry(host), name, out, err);
}

} // namespace bltzplug

#endif // BLITZNEXT_PLUGIN_LOADER_H
