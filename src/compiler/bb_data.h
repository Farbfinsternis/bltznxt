#ifndef BLITZNEXT_BB_DATA_H
#define BLITZNEXT_BB_DATA_H

// Data, Read und Restore - ein Teil des Programms, nicht der fertigen
// Laufzeit (SPEED.md): das erzeugte main() fuellt bb_data_pool_.

#include <cstddef>
#include <type_traits>
#include <vector>
#include "bb_string.h"
#include "bb_math.h"
// ---- Data / Read / Restore ----
//
// bb_DataVal is a tagged value that auto-converts to int, float, or bbString.
// The emitter fills bb_data_pool_ at the top of main() then uses
// bb_DataRead() for each Read statement.

struct bb_DataVal {
  enum Kind { KIND_INT, KIND_FLOAT, KIND_STR } kind;
  int     ival = 0;
  float   fval = 0.0f;
  bbString sval;

  explicit bb_DataVal(int v)
      : kind(KIND_INT), ival(v), fval(static_cast<float>(v)) {}
  explicit bb_DataVal(long v)    // prevents long-literal ambiguity (long→int vs long→float)
      : kind(KIND_INT), ival(static_cast<int>(v)), fval(static_cast<float>(v)) {}
  explicit bb_DataVal(float v)
      : kind(KIND_FLOAT), ival(static_cast<int>(v)), fval(v) {}
  explicit bb_DataVal(const bbString &v)
      : kind(KIND_STR), sval(v) {}

  bbString alsKette() const {
    switch (kind) {
      case KIND_INT:   return std::to_string(ival);
      case KIND_FLOAT: return bb_FloatToStr_(fval); // ftoa wie Str (BUG-68)
      default:         return sval;
    }
  }

  // **Ein** Konversionsoperator statt vier, und zwar nur fuer die drei
  // Zieltypen, die die Sprache kennt.
  //
  // Mit vier einzelnen Operatoren war `feld$ = wert` mehrdeutig: bbString ist
  // ein std::string, und dessen Zuweisung nimmt auch ein einzelnes `char` -
  // dorthin fuehrt der Weg ueber `operator int`. Solange jedes Read seinen
  // Wert selbst castete, fiel das nicht auf; seit ein Feld das Ziel sein darf
  // (BUG-85), steht die Zuweisung ohne Cast da und der Uebersetzer bricht ab.
  //
  // Die Umwandlung Zeichenkette -> Zahl geht ueber bb_ToInt/bb_ToFloat, also
  // ueber atoi/atof wie in der Referenz. Vorher stand hier std::stoi, das bei
  // "abc" eine **Ausnahme wirft**, wo das Original stillschweigend 0 liefert -
  // derselbe Unterschied, der bei Int() BUG-82 war, nur eine Ebene tiefer.
  template <class T, class = std::enable_if_t<
      std::is_same_v<T, int>   || std::is_same_v<T, float> ||
      std::is_same_v<T, double> || std::is_same_v<T, bbString>>>
  operator T() const {
    if constexpr (std::is_same_v<T, bbString>) {
      return alsKette();
    } else if constexpr (std::is_same_v<T, int>) {
      return kind == KIND_STR ? bb_ToInt(sval) : ival;
    } else {
      return static_cast<T>(kind == KIND_STR ? bb_ToFloat(sval) : fval);
    }
  }
};

inline std::vector<bb_DataVal> bb_data_pool_;
inline size_t                  bb_data_idx_ = 0;

inline bb_DataVal bb_DataRead() {
  // Das Original bricht hier ab (RTEX("Out of data") in _bbReadInt/Float/Str,
  // bbruntime/basic.cpp) statt mit einem erfundenen Wert weiterzulaufen.
  if (bb_data_idx_ >= bb_data_pool_.size()) {
    bb_RuntimeError("Out of data");
    return bb_DataVal(0);
  }
  return bb_data_pool_[bb_data_idx_++];
}

inline void bb_DataRestore(size_t idx = 0) {
  bb_data_idx_ = idx;
}

#endif // BLITZNEXT_BB_DATA_H
