#ifndef BLITZNEXT_BB_FILE_H
#define BLITZNEXT_BB_FILE_H

#include <cstdio>
#include <cstdint>
#include <filesystem>
#include <unordered_map>
#include <vector>
#include <iostream>
#include "bb_string.h"
#include "bb_path.h"   // Dateinamen sind ANSI-Bytes (BUG-202)

// ---- File Handle Management ----
//
// Blitz3D file handles are opaque ints (0 = invalid/error).
// Internally we map int → FILE*.

inline std::unordered_map<int, FILE*> bb_file_handles_;
inline int                            bb_file_next_id_ = 1;

// Returns the FILE* for a handle, or nullptr if invalid.
inline FILE* bb_file_get_(int handle) {
  auto it = bb_file_handles_.find(handle);
  return (it != bb_file_handles_.end()) ? it->second : nullptr;
}

// ---- Haken fuer TCP-Streams (bb_socket.h) ----
//
// Im Original ist ein TCP-Stream derselbe `bbStream` wie eine Datei, und
// ReadLine, WriteLine, ReadAvail und Eof arbeiten ohne Unterschied darauf.
// Bei uns liegen beide Arten in einem Handle-Raum; die vier Haken hier
// melden -1 (bzw. -1000), wenn das Handle kein Socket ist, und dann
// uebernimmt die Datei.
inline int (*bb_sock_read_hook_)(int, void*, int)        = nullptr;
inline int (*bb_sock_write_hook_)(int, const void*, int) = nullptr;
inline int (*bb_sock_avail_hook_)(int)                   = nullptr;
inline int (*bb_sock_eof_hook_)(int)                     = nullptr;
inline bool (*bb_sock_exists_hook_)(int)                 = nullptr;   // gehoert das Handle einem Socket?

// Zwischen Schreiben und Lesen auf demselben FILE* verlangt C ein fseek; ein
// bbStream des Originals (filebuf) braucht das nicht. Ohne lieferte
// OpenFile : WriteByte : ReadByte Unsinn, und Eof direkt nach dem Schreiben
// meldete 0 statt 1 (BUG-258). Gemerkt wird die letzte Richtung je Handle;
// nur ein Wechsel kostet das fseek, Lese- und Schreibschleifen nicht.
inline std::unordered_map<int, char> bb_file_last_op_;
inline void bb_file_turn_(int handle, FILE* f, char op) {
  char& last = bb_file_last_op_[handle];
  if (last && last != op) std::fseek(f, 0, SEEK_CUR);
  last = op;
}

// Ist das Handle eine offene Datei oder ein offener Socket-Stream?
inline bool bb_stream_exists_(int handle) {
  if (bb_file_handles_.count(handle)) return true;
  return bb_sock_exists_hook_ && bb_sock_exists_hook_(handle);
}

// Bis zu n Bytes lesen; liefert, wieviele es wurden.
inline int bb_stream_read_(int handle, void* buf, int n) {
  if (bb_sock_read_hook_) {
    const int r = bb_sock_read_hook_(handle, buf, n);
    if (r >= 0) return r;
  }
  FILE* f = bb_file_get_(handle);
  if (!f) return 0;
  bb_file_turn_(handle, f, 'r');
  return static_cast<int>(std::fread(buf, 1, static_cast<size_t>(n), f));
}

inline int bb_stream_write_(int handle, const void* buf, int n) {
  if (bb_sock_write_hook_) {
    const int r = bb_sock_write_hook_(handle, buf, n);
    if (r >= 0) return r;
  }
  FILE* f = bb_file_get_(handle);
  if (!f) return 0;
  bb_file_turn_(handle, f, 'w');
  return static_cast<int>(std::fwrite(buf, 1, static_cast<size_t>(n), f));
}

// Internal helper — opens a file, stores it, returns handle (0 on failure).
// Ein Fehlschlag ist kein Fehler: Programme pruefen so, ob eine Datei da ist
// (If Not ReadFile(...)). Das Original meldet nichts, auch im Debug-Modus
// nicht - daher keine Ausgabe auf stderr (BUG-228).
inline int bb_file_open_(const bbString &path, const char *mode) {
  FILE *f = std::fopen(bb_os_path_(path).c_str(), mode);
  if (!f) return 0;
  int id = bb_file_next_id_++;
  bb_file_handles_[id] = f;
  return id;
}

// ---- Open / Close ----

// OpenFile: read+write access to an existing file.
int bb_OpenFile(const bbString &path) {
  return bb_file_open_(path, "r+b");
}

// ReadFile: open for reading only.
int bb_ReadFile(const bbString &path) {
  return bb_file_open_(path, "rb");
}

// WriteFile: create or truncate for writing.
int bb_WriteFile(const bbString &path) {
  return bb_file_open_(path, "wb");
}

void bb_CloseFile(int handle) {
  auto it = bb_file_handles_.find(handle);
  if (it != bb_file_handles_.end()) {
    if (it->second) std::fclose(it->second);
    bb_file_handles_.erase(it);
  }
  bb_file_last_op_.erase(handle);
}

// ---- Position / Seek ----

int bb_FilePos(int handle) {
  FILE *f = bb_file_get_(handle);
  return f ? static_cast<int>(std::ftell(f)) : 0;
}

// Seeks to an absolute byte offset from the start of the file and returns the
// position reached. Im Original `SeekFile ( file_stream,pos )` mit int als
// Rueckgabetyp; bei uns war es eine reine Anweisung, `p = SeekFile(f, 0)`
// wurde also abgelehnt (BUG-44).
int bb_SeekFile(int handle, int pos) {
  FILE *f = bb_file_get_(handle);
  if (!f) return 0;
  std::fseek(f, static_cast<long>(pos), SEEK_SET);
  bb_file_last_op_.erase(handle);   // nach fseek geht beides
  return static_cast<int>(std::ftell(f));
}

// ---- Status ----

// Returns true if the current position is at or past end-of-file.
// Uses fgetc+ungetc (peek) — correct for both binary and text mode,
// and avoids the two-fseek overhead on every call.
bool bb_Eof(int handle) {
  if (bb_sock_eof_hook_) {
    const int e = bb_sock_eof_hook_(handle);
    if (e != -1000) return e != 0;
  }
  FILE *f = bb_file_get_(handle);
  if (!f) return true;
  bb_file_turn_(handle, f, 'r');
  int c = std::fgetc(f);
  if (c == EOF) return true;
  std::ungetc(c, f);
  return false;
}

// ReadAvail meldet bei Sockets die wartenden Bytes. Bei einer Datei ist es im
// Original immer 0 - bbReadAvail fragt filebuf::in_avail, und das ist bei
// Dateien vor, waehrend und nach dem Lesen 0. Wir meldeten die restlichen
// Bytes (BUG-211).
int bb_ReadAvail(int handle) {
  if (bb_sock_avail_hook_) {
    const int a = bb_sock_avail_hook_(handle);
    if (a >= 0) return a;
  }
  bb_file_get_(handle);   // ungueltiges Handle wie im Original melden
  return 0;
}

// ---- Write Primitives (M26) ----

void bb_WriteByte(int handle, int val) {
  uint8_t b = static_cast<uint8_t>(val & 0xFF);
  bb_stream_write_(handle, &b, 1);
}

void bb_WriteShort(int handle, int val) {
  uint16_t s = static_cast<uint16_t>(val & 0xFFFF);
  bb_stream_write_(handle, &s, 2);
}

void bb_WriteInt(int handle, int val) {
  bb_stream_write_(handle, &val, 4);
}

void bb_WriteFloat(int handle, float val) {
  bb_stream_write_(handle, &val, 4);
}

// Wie bbWriteString: erst die Laenge als 4-Byte-Ganzzahl, dann genau die Zeichen
// (BUG-117; vorher mit Nullbyte, das die Dateien des Originals nicht las).
void bb_WriteString(int handle, const bbString &s) {
  const int n = static_cast<int>(s.size());
  bb_stream_write_(handle, &n, 4);
  if (n > 0) bb_stream_write_(handle, s.c_str(), n);
}

// Writes a string followed by a newline character.
// Das Zeilenende ist CRLF, nicht LF. bbWriteLine in bbruntime/bbstream.cpp
// schreibt den String und danach ausdruecklich s->write( "\r\n",2 ) - zwei
// Bytes, unabhaengig vom Betriebssystem, denn ein Blitz3D-Stream ist immer
// binaer (unsere Handles ebenso: "wb", "rb", "r+b"). Am laufenden Original
// gemessen (2026-09-10): "AB", "" und "C" ergeben die Bytes
// 65 66 13 10 13 10 67 13 10, und FilePos steht nach WriteLine "AB" auf 4.
//
// bb_ReadLine braucht dafuer nichts: es verwirft jedes '\r' und bricht bei
// '\n' ab, genau wie bbReadLine. Zwischen zwei Blitz3D-Programmen faellt der
// Unterschied deshalb nicht auf - nach aussen schon (BUG-77).
void bb_WriteLine(int handle, const bbString &s) {
  bb_stream_write_(handle, s.c_str(), static_cast<int>(s.size()));
  bb_stream_write_(handle, "\r\n", 2);
}

// WriteBytes / ReadBytes are implemented in bb_bank.h (requires bank handles).

// ---- Read Primitives (M25) ----

int bb_ReadByte(int handle) {
  uint8_t b = 0;
  bb_stream_read_(handle, &b, 1);
  return static_cast<int>(b);
}

int bb_ReadShort(int handle) {
  uint16_t s = 0;
  bb_stream_read_(handle, &s, 2);
  return static_cast<int>(s);
}

int bb_ReadInt(int handle) {
  int val = 0;
  bb_stream_read_(handle, &val, 4);
  return val;
}

float bb_ReadFloat(int handle) {
  float val = 0.0f;
  bb_stream_read_(handle, &val, 4);
  return val;
}

// Wie bbReadString: 4-Byte-Laenge, dann so viele Zeichen, wie da sind. Fehlt schon
// die Laenge (Dateiende, Ende einer Nachricht), ist der String leer.
bbString bb_ReadString(int handle) {
  bbString result;
  int n = 0;
  if (bb_stream_read_(handle, &n, 4) != 4 || n <= 0) return result;
  if (n > (1 << 26)) return result;              // kein vernuenftiger String, nicht den Speicher sprengen
  std::string buf(static_cast<size_t>(n), '\0');
  const int got = bb_stream_read_(handle, &buf[0], n);
  if (got > 0) result.assign(buf.data(), static_cast<size_t>(got));
  return result;
}

// Reads a newline-terminated string, stripping \r\n.
bbString bb_ReadLine(int handle) {
  bbString result;
  char c = 0;
  while (bb_stream_read_(handle, &c, 1) == 1 && c != '\n')
    if (c != '\r') result += c;
  return result;
}


// ---- Directory Iteration (M27) ----
//
// Wie im Original ueber FindFirstFile/FindNextFile (BUG-215): damit kommen
// "." und ".." in jedem gewoehnlichen Ordner zuerst, auch in einem leeren,
// im Stamm eines Laufwerks dagegen nicht - so liefert es Blitz3D (gemessen).
// std::filesystem::directory_iterator laesst beide immer aus, und Code, der
// die ersten zwei Eintraege ueberspringt, verlor zwei echte Dateien. Die
// Namen werden beim Oeffnen eingesammelt.

struct bb_DirList_ {
  std::vector<bbString> names;
  size_t                next = 0;
};

inline std::unordered_map<int, bb_DirList_> bb_dir_handles_;
inline int                                  bb_dir_next_id_ = 1;

// Opens a directory for iteration; returns handle (0 on failure).
int bb_ReadDir(const bbString &path) {
  bb_DirList_ list;
#ifdef _WIN32
  std::wstring pat = bb_path_(path).wstring();
  if (!pat.empty() && pat.back() != L'\\' && pat.back() != L'/') pat += L'\\';
  pat += L'*';
  WIN32_FIND_DATAW fd;
  HANDLE h = FindFirstFileW(pat.c_str(), &fd);
  if (h == INVALID_HANDLE_VALUE) {
    std::cerr << "[runtime] ReadDir: cannot open directory: " << path << "\n";
    return 0;
  }
  do {
    list.names.push_back(bb_narrow_from_(fd.cFileName, CP_ACP));
  } while (FindNextFileW(h, &fd));
  FindClose(h);
#else
  std::error_code ec;
  std::filesystem::directory_iterator di(bb_path_(path), ec);
  if (ec) {
    std::cerr << "[runtime] ReadDir: cannot open directory: " << path << "\n";
    return 0;
  }
  list.names = {".", ".."};
  for (; di != std::filesystem::directory_iterator{}; di.increment(ec))
    list.names.push_back(bb_ansi_(di->path().filename()));
#endif
  const int id = bb_dir_next_id_++;
  bb_dir_handles_[id] = std::move(list);
  return id;
}

// Returns the next filename in the directory, or "" when exhausted.
bbString bb_NextFile(int handle) {
  auto it = bb_dir_handles_.find(handle);
  if (it == bb_dir_handles_.end()) return "";
  auto &l = it->second;
  if (l.next >= l.names.size()) return "";
  return l.names[l.next++];
}

void bb_CloseDir(int handle) {
  bb_dir_handles_.erase(handle);
}

// Cleanup hook — called by bbEnd().  Closes all open file and dir handles.
inline void bb_file_quit_() {
  for (auto &[id, f] : bb_file_handles_)
    if (f) std::fclose(f);
  bb_file_handles_.clear();
  bb_dir_handles_.clear();
}

// ---- Directory & File Operations (M27) ----

bbString bb_CurrentDir() {
  std::error_code ec;
  auto p = std::filesystem::current_path(ec);
  if (ec) return bbString("");
  // Das Original haengt immer einen Trenner an ("F:\dev\", der Stamm bleibt
  // "F:\"), Programme bauen damit CurrentDir()+"datei" (gemessen, BUG-202).
  bbString d = bb_ansi_(p);
#ifdef _WIN32
  if (d.empty() || (d.back() != '\\' && d.back() != '/')) d += '\\';
#else
  if (d.empty() || d.back() != '/') d += '/';
#endif
  return d;
}

void bb_ChangeDir(const bbString &path) {
  std::error_code ec;
  std::filesystem::current_path(bb_path_(path), ec);
  if (ec) std::cerr << "[runtime] ChangeDir failed: " << ec.message() << "\n";
}

void bb_CreateDir(const bbString &path) {
  std::error_code ec;
  std::filesystem::create_directory(bb_path_(path), ec);
  if (ec) std::cerr << "[runtime] CreateDir failed: " << ec.message() << "\n";
}

// Wie bbDeleteDir (RemoveDirectory): nur ein leerer Ordner verschwindet, ein
// voller bleibt samt Inhalt stehen, eine Datei ebenso. Bis BUG-257 loeschte
// BLTZNXT mit remove_all den ganzen Baum - gemessen 2026-12-14 am Original.
void bb_DeleteDir(const bbString &path) {
  std::error_code ec;
  const auto p = bb_path_(path);
  if (!std::filesystem::is_directory(p, ec)) return;
  std::filesystem::remove(p, ec);
  if (ec) std::cerr << "[runtime] DeleteDir failed: " << ec.message() << "\n";
}

// Returns 0=none, 1=file, 2=directory.
int bb_FileType(const bbString &path) {
  std::error_code ec;
  auto st = std::filesystem::status(bb_path_(path), ec);
  if (ec || !std::filesystem::exists(st)) return 0;
  if (std::filesystem::is_directory(st))   return 2;
  if (std::filesystem::is_regular_file(st)) return 1;
  return 0;
}

// Returns file size in bytes, or 0 on error.
int bb_FileSize(const bbString &path) {
  std::error_code ec;
  auto sz = std::filesystem::file_size(bb_path_(path), ec);
  return ec ? 0 : static_cast<int>(sz);
}

// Copies src to dst, overwriting if dst exists.
//
// BUG-233: std::filesystem::copy_file aus MinGWs libstdc++ hielt unter
// Windows jede vorhandene Zieldatei fuer "dieselbe Datei" (st_ino ist dort
// immer 0) und brach trotz overwrite_existing mit "File exists" ab - das Ziel
// blieb alt. Das Original ruft CopyFile(src, dst, FALSE) aus der Win32-API
// auf; das tun wir auch.
void bb_CopyFile(const bbString &src, const bbString &dst) {
#ifdef _WIN32
  if (!CopyFileW(bb_path_(src).c_str(), bb_path_(dst).c_str(), FALSE)) {
    const DWORD err = GetLastError();
    std::cerr << "[runtime] CopyFile failed: "
              << std::system_category().message((int)err) << "\n";
  }
#else
  std::error_code ec;
  std::filesystem::copy_file(bb_path_(src), bb_path_(dst),
    std::filesystem::copy_options::overwrite_existing, ec);
  if (ec) std::cerr << "[runtime] CopyFile failed: " << ec.message() << "\n";
#endif
}

void bb_DeleteFile(const bbString &path) {
  std::error_code ec;
  std::filesystem::remove(bb_path_(path), ec);
  if (ec) std::cerr << "[runtime] DeleteFile failed: " << ec.message() << "\n";
}

#endif // BLITZNEXT_BB_FILE_H
