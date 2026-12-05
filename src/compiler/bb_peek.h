#ifndef BLITZNEXT_BB_PEEK_H
#define BLITZNEXT_BB_PEEK_H

// Peek und Poke - klein und heiss: das Programm setzt sie direkt ein, statt
// die fertige Laufzeit aufzurufen (SPEED.md; als Aufruf waren Baenke im
// Messprogramm 35 % langsamer). Der Rest der Baenke steht in bb_bank.h.

#include <cstdint>
#include <cstring>
#include <unordered_map>
#include <vector>
#include "bb_string.h"  // bb_RuntimeError

// ---- Bank Handle Management ----
//
// A "bank" in Blitz3D is a raw byte buffer addressed by an int handle.
// Internally we map int → std::vector<uint8_t>.

inline std::unordered_map<int, std::vector<uint8_t>> bb_bank_handles_;
inline int                                            bb_bank_next_id_ = 1;

// Returns pointer to the bank vector, or nullptr if handle is invalid.
inline std::vector<uint8_t>* bb_bank_get_(int handle) {
  auto it = bb_bank_handles_.find(handle);
  return (it != bb_bank_handles_.end()) ? &it->second : nullptr;
}

// Bounds-checks [offset, offset+size) against the bank; calls RuntimeError
// and returns false on violation.  Returns true when access is valid.
inline bool bb_bank_check_(std::vector<uint8_t>* b, int offset, int size) {
  if (!b || offset < 0 || offset + size > static_cast<int>(b->size())) {
    bb_RuntimeError("bank access out of bounds");
    return false;
  }
  return true;
}

// ---- Peek / Poke (M29) ----

inline void bb_PokeByte(int handle, int offset, int val) {
  auto* b = bb_bank_get_(handle);
  if (!bb_bank_check_(b, offset, 1)) return;
  (*b)[static_cast<size_t>(offset)] = static_cast<uint8_t>(val & 0xFF);
}

inline void bb_PokeShort(int handle, int offset, int val) {
  auto* b = bb_bank_get_(handle);
  if (!bb_bank_check_(b, offset, 2)) return;
  uint16_t s = static_cast<uint16_t>(val & 0xFFFF);
  std::memcpy(b->data() + offset, &s, 2);
}

inline void bb_PokeInt(int handle, int offset, int val) {
  auto* b = bb_bank_get_(handle);
  if (!bb_bank_check_(b, offset, 4)) return;
  std::memcpy(b->data() + offset, &val, 4);
}

inline void bb_PokeFloat(int handle, int offset, float val) {
  auto* b = bb_bank_get_(handle);
  if (!bb_bank_check_(b, offset, 4)) return;
  std::memcpy(b->data() + offset, &val, 4);
}

inline int bb_PeekByte(int handle, int offset) {
  auto* b = bb_bank_get_(handle);
  if (!bb_bank_check_(b, offset, 1)) return 0;
  return static_cast<int>((*b)[static_cast<size_t>(offset)]);
}

inline int bb_PeekShort(int handle, int offset) {
  auto* b = bb_bank_get_(handle);
  if (!bb_bank_check_(b, offset, 2)) return 0;
  uint16_t s;
  std::memcpy(&s, b->data() + offset, 2);
  return static_cast<int>(s);
}

inline int bb_PeekInt(int handle, int offset) {
  auto* b = bb_bank_get_(handle);
  if (!bb_bank_check_(b, offset, 4)) return 0;
  int val;
  std::memcpy(&val, b->data() + offset, 4);
  return val;
}

inline float bb_PeekFloat(int handle, int offset) {
  auto* b = bb_bank_get_(handle);
  if (!bb_bank_check_(b, offset, 4)) return 0.0f;
  float val;
  std::memcpy(&val, b->data() + offset, 4);
  return val;
}

#endif // BLITZNEXT_BB_PEEK_H
