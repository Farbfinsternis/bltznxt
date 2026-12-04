#ifndef BLITZNEXT_PLUGIN_LOADER_OS_H
#define BLITZNEXT_PLUGIN_LOADER_OS_H

// ---- Plugin-Lader: Betriebssystem-Teil (PLUGINS.md) ------------------------
//
// Die in plugin_loader.h angekuendigten Funktionen, die windows.h bzw.
// dlfcn.h brauchen. Getrennt, weil windows.h im Compiler nicht vor parser.h
// stehen darf (winnt.h kennt ein `TokenType`); blitzcc bindet diesen Header
// deshalb erst nach host.h ein, die Laufzeit ueber bb_plugin.h.

#include "plugin_loader.h"

#ifdef _WIN32
  #ifndef WIN32_LEAN_AND_MEAN
    #define WIN32_LEAN_AND_MEAN
  #endif
  #include <windows.h>
#else
  #include <dlfcn.h>
#endif

#include "plugin_deps.h"

namespace bltzplug {

inline std::string osLastError() {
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

// Abhaengigkeiten des Plugins (steam_api64.dll ...) werden in seinem eigenen
// Ordner gesucht, nicht im Arbeitsverzeichnis. Unter Linux findet das Plugin
// sie selbst ueber seinen rpath ($ORIGIN).
inline void *osOpenLibrary(const std::filesystem::path &file, std::string &err) {
#ifdef _WIN32
  void *h = LoadLibraryExW(file.wstring().c_str(), nullptr,
                           LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR | LOAD_LIBRARY_SEARCH_DEFAULT_DIRS);
#else
  void *h = dlopen(file.c_str(), RTLD_NOW | RTLD_LOCAL);
#endif
  if (h) return h;
  err = osLastError();
#ifdef _WIN32
  // Windows sagt nicht, welches Modul fehlt; Linux nennt es in dlerror selbst
  const auto missing = missingDependencies(file);
  if (!missing.empty()) {
    err += " (missing: ";
    for (size_t i = 0; i < missing.size(); ++i) err += (i ? ", " : "") + missing[i];
    err += mingwRuntime(missing[0]) ? " - link the plugin with -static)" : ")";
  }
#endif
  return h;
}

inline void *osSymbol(void *lib, const char *name) {
#ifdef _WIN32
  return reinterpret_cast<void *>(GetProcAddress(static_cast<HMODULE>(lib), name));
#else
  return dlsym(lib, name);
#endif
}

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

} // namespace bltzplug

#endif // BLITZNEXT_PLUGIN_LOADER_OS_H
