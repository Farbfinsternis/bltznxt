#ifndef BLITZNEXT_PLUGIN_DEPS_H
#define BLITZNEXT_PLUGIN_DEPS_H

// ---- Abhaengigkeiten einer Plugin-Bibliothek (PLUGINS.md, PL6) -------------
//
// Liest die Bibliotheken, von denen ein Plugin abhaengt, direkt aus der Datei
// (PE-Importtabelle bzw. DT_NEEDED im ELF), ohne sie zu laden. Gebraucht von
// osOpenLibrary (Windows nennt beim Laden nur "Das angegebene Modul wurde
// nicht gefunden", nicht welches - beim Steam-Versuch war es
// libwinpthread-1.dll) und von blitzcc -plugin-check.
//
// Braucht windows.h bzw. dlfcn.h; eingebunden ueber plugin_loader_os.h.

#include <algorithm>
#include <cctype>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <initializer_list>
#include <iterator>
#include <optional>
#include <string>
#include <vector>

namespace bltzplug {

namespace fs = std::filesystem;

inline std::optional<std::vector<char>> readAll(const fs::path &file) {
  std::ifstream in(file, std::ios::binary);
  if (!in) return std::nullopt;
  return std::vector<char>((std::istreambuf_iterator<char>(in)), std::istreambuf_iterator<char>());
}

template <class T>
inline bool peek(const std::vector<char> &b, size_t off, T &out) {
  if (off > b.size() || b.size() - off < sizeof(T)) return false;
  std::memcpy(&out, b.data() + off, sizeof(T));
  return true;
}

inline std::string cstrAt(const std::vector<char> &b, size_t off) {
  std::string s;
  while (off < b.size() && b[off]) s += b[off++];
  return s;
}

// PE (32 und 64 Bit): Namen aus der Importtabelle
inline std::optional<std::vector<std::string>> peImports(const std::vector<char> &b) {
  uint16_t mz = 0;
  uint32_t peOff = 0, sig = 0;
  if (!peek(b, 0, mz) || mz != 0x5A4D || !peek(b, 0x3C, peOff) || !peek(b, peOff, sig) ||
      sig != 0x00004550)
    return std::nullopt;
  const size_t coff = peOff + 4;
  uint16_t nsec = 0, optSize = 0, magic = 0;
  if (!peek(b, coff + 2, nsec) || !peek(b, coff + 16, optSize)) return std::nullopt;
  const size_t opt = coff + 20;
  if (!peek(b, opt, magic)) return std::nullopt;
  // Datenverzeichnis 1 (Importe): PE32 ab 96, PE32+ ab 112, je 8 Byte
  const size_t dirs = opt + (magic == 0x20B ? 112 : 96);
  uint32_t impRva = 0, impSize = 0;
  if (!peek(b, dirs + 8, impRva) || !peek(b, dirs + 12, impSize)) return std::nullopt;
  std::vector<std::string> out;
  if (!impRva) return out;
  const size_t secs = opt + optSize;
  auto rvaToOff = [&](uint32_t rva) -> std::optional<size_t> {
    for (uint16_t i = 0; i < nsec; ++i) {
      const size_t s = secs + (size_t)i * 40;
      uint32_t vsize = 0, vaddr = 0, rawSize = 0, rawPtr = 0;
      if (!peek(b, s + 8, vsize) || !peek(b, s + 12, vaddr) || !peek(b, s + 16, rawSize) ||
          !peek(b, s + 20, rawPtr))
        return std::nullopt;
      const uint32_t span = std::max(vsize, rawSize);
      if (rva >= vaddr && rva < vaddr + span) return (size_t)rawPtr + (rva - vaddr);
    }
    return std::nullopt;
  };
  auto desc = rvaToOff(impRva);
  if (!desc) return std::nullopt;
  for (size_t d = *desc;; d += 20) {
    uint32_t nameRva = 0, first = 0;
    if (!peek(b, d + 12, nameRva) || !peek(b, d + 16, first)) break;
    if (!nameRva && !first) break;
    if (auto n = rvaToOff(nameRva)) out.push_back(cstrAt(b, *n));
    if (out.size() > 4096) break;
  }
  return out;
}

// ELF (64 Bit, little endian): Eintraege des dynamischen Abschnitts mit
// diesen Tags als Strings - DT_NEEDED (1), DT_RPATH (15), DT_RUNPATH (29)
inline std::optional<std::vector<std::string>> elfDynamic(const std::vector<char> &b,
                                                          std::initializer_list<int64_t> tags) {
  if (b.size() < 64 || std::memcmp(b.data(), "\x7f" "ELF", 4) != 0 || b[4] != 2 || b[5] != 1)
    return std::nullopt;
  uint64_t phoff = 0;
  uint16_t phentsize = 0, phnum = 0;
  if (!peek(b, 32, phoff) || !peek(b, 54, phentsize) || !peek(b, 56, phnum)) return std::nullopt;
  struct Load { uint64_t vaddr, off, size; };
  std::vector<Load> loads;
  uint64_t dynOff = 0, dynSize = 0;
  for (uint16_t i = 0; i < phnum; ++i) {
    const size_t p = phoff + (size_t)i * phentsize;
    uint32_t type = 0;
    uint64_t off = 0, vaddr = 0, filesz = 0;
    if (!peek(b, p, type) || !peek(b, p + 8, off) || !peek(b, p + 16, vaddr) || !peek(b, p + 32, filesz))
      return std::nullopt;
    if (type == 1) loads.push_back({vaddr, off, filesz});
    if (type == 2) { dynOff = off; dynSize = filesz; }
  }
  std::vector<std::string> out;
  if (!dynOff) return out;
  std::vector<uint64_t> wanted;
  uint64_t strtab = 0;
  for (uint64_t d = dynOff; d + 16 <= dynOff + dynSize; d += 16) {
    int64_t tag = 0;
    uint64_t val = 0;
    if (!peek(b, d, tag) || !peek(b, d + 8, val) || tag == 0) break;
    if (std::find(tags.begin(), tags.end(), tag) != tags.end()) wanted.push_back(val);
    if (tag == 5) strtab = val;
  }
  uint64_t strOff = 0;
  bool found = false;
  for (const auto &l : loads)
    if (strtab >= l.vaddr && strtab < l.vaddr + l.size) { strOff = l.off + (strtab - l.vaddr); found = true; }
  if (!found) return std::nullopt;
  for (uint64_t n : wanted) out.push_back(cstrAt(b, strOff + n));
  return out;
}

inline std::optional<std::vector<std::string>> dependencies(const fs::path &file) {
  auto b = readAll(file);
  if (!b) return std::nullopt;
  if (auto pe = peImports(*b)) return pe;
  return elfDynamic(*b, {1});
}

// Linux: findet die Bibliothek, was neben ihr liegt? Nur mit $ORIGIN in
// ihrem rpath (der Ordner des Programms wird nicht durchsucht). Windows
// sucht ohnehin neben der Bibliothek; dort immer true.
inline bool findsNeighbours(const fs::path &file) {
  auto b = readAll(file);
  if (!b || peImports(*b)) return true;
  auto paths = elfDynamic(*b, {15, 29});
  if (!paths) return true;
  for (const auto &p : *paths)
    if (p.find("$ORIGIN") != std::string::npos || p.find("${ORIGIN}") != std::string::npos) return true;
  return false;
}

// Kommt das System selbst mit dieser Bibliothek?
inline bool systemLibrary(const std::string &name) {
#ifdef _WIN32
  std::string lo = name;
  for (auto &c : lo) c = (char)std::tolower((unsigned char)c);
  if (lo.rfind("api-ms-win-", 0) == 0 || lo.rfind("ext-ms-", 0) == 0) return true;
  wchar_t sys[MAX_PATH];
  const UINT n = GetSystemDirectoryW(sys, MAX_PATH);
  if (n == 0 || n >= MAX_PATH) return false;
  std::error_code ec;
  return fs::exists(fs::path(sys) / fs::u8path(name), ec);
#else
  void *h = dlopen(name.c_str(), RTLD_LAZY | RTLD_LOCAL);
  if (h) dlclose(h);
  return h != nullptr;
#endif
}

inline bool mingwRuntime(const std::string &name) {
  std::string lo = name;
  for (auto &c : lo) c = (char)std::tolower((unsigned char)c);
  return lo == "libwinpthread-1.dll" || lo == "libgcc_s_seh-1.dll" || lo == "libgcc_s_dw2-1.dll" ||
         lo == "libstdc++-6.dll";
}

// Abhaengigkeiten von `file`, die weder neben ihr liegen noch zum System
// gehoeren - die, an denen das Laden scheitert. Leer, wenn alles da ist oder
// die Datei sich nicht lesen laesst.
inline std::vector<std::string> missingDependencies(const fs::path &file) {
  std::vector<std::string> out;
  auto deps = dependencies(file);
  if (!deps) return out;
  std::error_code ec;
  for (const auto &d : *deps)
    if (!fs::exists(file.parent_path() / fs::u8path(d), ec) && !systemLibrary(d)) out.push_back(d);
  return out;
}

} // namespace bltzplug

#endif // BLITZNEXT_PLUGIN_DEPS_H
