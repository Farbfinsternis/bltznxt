#ifndef BLITZNEXT_BB_ARRAY_H
#define BLITZNEXT_BB_ARRAY_H

// Feldzugriffe des erzeugten Codes, mit Grenzpruefung und den Meldungen des
// Originals (_bbArrayBoundsEx und _bbVecBoundsEx in bbruntime/basic.cpp).
// Blitz3D prueft nur im Debug-Bau; hier immer, wie bei ungueltigen Handles
// (DEBUGGER.md, Frage 4). Vorher endete ein Dim-Feld mit der C++-Meldung
// "std::out_of_range" (BUG-243), und ein festes Feld schrieb still in fremden
// Speicher (BUG-244).
//
// Klein und heiss, darum ganz im Programm wie bb_peek.h. Die Meldung steht in
// einer eigenen Funktion, damit g++ sie aus den Schleifen heraushaelt.

#include <array>
#include <cstddef>
#include <vector>
#include "bb_string.h"  // bb_RuntimeError

[[noreturn, gnu::cold, gnu::noinline]] inline void bb_array_bounds_() {
  bb_RuntimeError("Array index out of bounds");
}
[[noreturn, gnu::cold, gnu::noinline]] inline void bb_vec_bounds_() {
  bb_RuntimeError("Blitz array index out of bounds");
}

// "Dim a(n)": eine Dimension; "a(i,j)" ist bb_at_(bb_at_(a, i), j). Der Index
// wird vorzeichenlos verglichen, ein negativer liegt damit immer ausserhalb.
template <typename T> inline T &bb_at_(std::vector<T> &a, int i) {
  if (static_cast<size_t>(static_cast<unsigned>(i)) >= a.size()) bb_array_bounds_();
  return a[static_cast<unsigned>(i)];
}

// "Local a[n]", "Field a[n]": festes Feld mit den Indizes 0 bis n
template <typename T, size_t N> inline T &bb_vat_(std::array<T, N> &a, int i) {
  if (static_cast<size_t>(static_cast<unsigned>(i)) >= N) bb_vec_bounds_();
  return a[static_cast<unsigned>(i)];
}

#endif // BLITZNEXT_BB_ARRAY_H
