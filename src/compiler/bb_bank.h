#ifndef BLITZNEXT_BB_BANK_H
#define BLITZNEXT_BB_BANK_H

#include <cstdint>
#include <cstring>
#include <vector>
#include <unordered_map>
#include <iostream>
#include "bb_system.h"  // bb_RuntimeError
#include "bb_file.h"    // bb_file_get_ — for ReadBytes/WriteBytes
#include "bb_peek.h"    // Handle-Tabelle, Peek/Poke

// Handle-Tabelle und Peek/Poke: bb_peek.h (ueber bb_api.h; das Programm
// setzt sie direkt ein, SPEED.md)

// ---- Allocation (M28) ----

// Allocates a zeroed bank of `size` bytes; returns handle (never 0).
// Groesse optional: im Original `CreateBank ( [size] )` (BUG-44).
int bb_CreateBank(int size) {
  int id = bb_bank_next_id_++;
  bb_bank_handles_[id] = std::vector<uint8_t>(static_cast<size_t>(size), 0);
  return id;
}

void bb_FreeBank(int handle) {
  bb_bank_handles_.erase(handle);
}

// Returns the size in bytes of the bank, or 0 for an invalid handle.
int bb_BankSize(int handle) {
  auto* b = bb_bank_get_(handle);
  return b ? static_cast<int>(b->size()) : 0;
}

// Resizes the bank; zero-fills any newly added bytes.
void bb_ResizeBank(int handle, int newsize) {
  auto* b = bb_bank_get_(handle);
  if (b) b->resize(static_cast<size_t>(newsize), 0);
}

// Copies `count` bytes from src[srcOffset] to dst[dstOffset].
// Uses memmove so overlapping regions within the same buffer are safe.
void bb_CopyBank(int src, int srcOffset, int dst, int dstOffset, int count) {
  if (count <= 0) return;
  auto* s = bb_bank_get_(src);
  auto* d = bb_bank_get_(dst);
  if (!s || !d) { bb_RuntimeError("CopyBank: invalid handle"); return; }
  if (srcOffset < 0 || srcOffset + count > static_cast<int>(s->size()) ||
      dstOffset < 0 || dstOffset + count > static_cast<int>(d->size())) {
    bb_RuntimeError("CopyBank: out of bounds");
    return;
  }
  std::memmove(d->data() + dstOffset, s->data() + srcOffset,
               static_cast<size_t>(count));
}

// ---- ReadBytes / WriteBytes (File ↔ Bank) ----
//
// Transfers `count` bytes between a file handle and a bank at `offset`.
// Replaces the stubs that were in bb_file.h.

// Reihenfolge und Rueckgabetyp nach dem Original: `WriteBytes ( bank,file,
// offset,count )` und `ReadBytes ( bank,file,offset,count )`, beide liefern
// die Zahl der uebertragenen Bytes. Bei uns standen bank und file vertauscht -
// ein gueltiges Blitz3D-Programm uebertrug damit still in die falsche
// Richtung, ohne dass irgendetwas gemeldet wurde (BUG-44).
int bb_WriteBytes(int bankHandle, int fileHandle, int offset, int count) {
  if (count <= 0) return 0;
  auto* b = bb_bank_get_(bankHandle);
  if (!bb_stream_exists_(fileHandle)) { std::cerr << "[runtime] WriteBytes: invalid file handle\n"; return 0; }
  if (!bb_bank_check_(b, offset, count)) return 0;
  return bb_stream_write_(fileHandle, b->data() + offset, count);      // Datei oder Socket
}

int bb_ReadBytes(int bankHandle, int fileHandle, int offset, int count) {
  if (count <= 0) return 0;
  auto* b = bb_bank_get_(bankHandle);
  if (!bb_stream_exists_(fileHandle)) { std::cerr << "[runtime] ReadBytes: invalid file handle\n"; return 0; }
  if (!bb_bank_check_(b, offset, count)) return 0;
  return bb_stream_read_(fileHandle, b->data() + offset, count);       // Datei oder Socket
}

// Cleanup hook — called by bbEnd().  Frees all remaining bank handles.
inline void bb_bank_quit_() {
  bb_bank_handles_.clear();
}

#endif // BLITZNEXT_BB_BANK_H
