#ifndef BLITZNEXT_BB_DEBUG_H
#define BLITZNEXT_BB_DEBUG_H

// Debug-Bau (blitzcc -d, DEBUGGER.md): Marken, Rahmen und Tabellen.
//
// Nur das erzeugte Programm bindet diese Datei ein, und nur mit -d; ein
// Release-Bau weiss nichts davon. Der Emitter schreibt
//   - vor jede Anweisung eine Marke BB_ST(n): sie merkt sich im Rahmen, wo das
//     Programm steht, und prueft ein Byte, ob es dort halten soll,
//   - in jede Funktion (und in main) einen Rahmen mit Zeigern auf Parameter
//     und lokale Variablen,
//   - ans Dateiende die Tabellen: Marken, Dateien, Globals, Konstanten, Types.
// Was daraus wird - Fehler mit Ort, Haltepunkte, die Verbindung zur IDE -, steht
// in bb_debug.cpp (Teil der fertigen Laufzeit).

#include <array>
#include <atomic>
#include <cstddef>
#include <string>
#include <type_traits>
#include <vector>

#include "bb_api.h"

// ---- Werte: die Form eines Werts folgt aus seinem C++-Typ ----

enum class bb_dbg_kind_ : unsigned char {
  Int, Float, String,
  Object,   // Variable mit Objekttyp
  Fixed,    // festes Feld a[n]
  Dim       // eine Dimension eines Dim-Felds; die naechste steckt in elem
};

struct bb_dbg_type_;
struct bb_dbg_struct_;
using bb_dbg_type_fn_ = const bb_dbg_type_ &(*)();

struct bb_dbg_type_ {
  bb_dbg_kind_         kind;
  bb_dbg_type_fn_      elem;                    // Fixed, Dim
  std::size_t        (*size)(const void *);     // Fixed, Dim: Zahl der Elemente
  void              *(*at)(void *, std::size_t);
  const bb_dbg_struct_ *type;                   // Object: der Blitz-Type
  void              *(*object)(const void *);   // Object: lebendes Objekt oder nullptr
  void               (*clear)(void *) = nullptr;   // Object: auf Null setzen
};

struct bb_dbg_field_ {
  const char     *name;
  bb_dbg_type_fn_ type;
  void         *(*at)(void *object);
};

struct bb_dbg_struct_ {
  const char          *name;
  const bb_dbg_field_ *fields;
  int                  nfields;
  void              *(*first)();          // die Liste aller Objekte, ohne geloeschte
  void              *(*next)(void *);
};

// Der Emitter spezialisiert das je Type mit "static const bb_dbg_struct_ v"
template <class T> struct bb_dbg_struct_of_;

template <class T> struct bb_dbg_make_;
template <> struct bb_dbg_make_<int> {
  static bb_dbg_type_ get() { return {bb_dbg_kind_::Int, nullptr, nullptr, nullptr, nullptr, nullptr}; }
};
template <> struct bb_dbg_make_<float> {
  static bb_dbg_type_ get() { return {bb_dbg_kind_::Float, nullptr, nullptr, nullptr, nullptr, nullptr}; }
};
template <> struct bb_dbg_make_<bbString> {
  static bb_dbg_type_ get() { return {bb_dbg_kind_::String, nullptr, nullptr, nullptr, nullptr, nullptr}; }
};

template <class T>
inline const bb_dbg_type_ &bb_dbg_type_of_() {
  static const bb_dbg_type_ t = bb_dbg_make_<T>::get();
  return t;
}
// Fuer decltype(variable): ein Parameter "v[2]" ist eine Referenz, ein Const const
template <class T>
inline constexpr bb_dbg_type_fn_ bb_dbg_type_v_ =
    &bb_dbg_type_of_<std::remove_cv_t<std::remove_reference_t<T>>>;

template <class T> struct bb_dbg_make_<bb_ref<T>> {
  static bb_dbg_type_ get() {
    return {bb_dbg_kind_::Object, nullptr, nullptr, nullptr, &bb_dbg_struct_of_<T>::v,
            [](const void *p) -> void * {
              T *o = static_cast<const bb_ref<T> *>(p)->get();
              return o && o->__alive__ ? o : nullptr;
            },
            [](void *p) { *static_cast<bb_ref<T> *>(p) = nullptr; }};
  }
};
template <class T, std::size_t N> struct bb_dbg_make_<std::array<T, N>> {
  static bb_dbg_type_ get() {
    return {bb_dbg_kind_::Fixed, &bb_dbg_type_of_<T>,
            [](const void *) -> std::size_t { return N; },
            [](void *p, std::size_t i) -> void * { return &(*static_cast<std::array<T, N> *>(p))[i]; },
            nullptr, nullptr};
  }
};
template <class T> struct bb_dbg_make_<std::vector<T>> {
  static bb_dbg_type_ get() {
    return {bb_dbg_kind_::Dim, &bb_dbg_type_of_<T>,
            [](const void *p) -> std::size_t { return static_cast<const std::vector<T> *>(p)->size(); },
            [](void *p, std::size_t i) -> void * { return &(*static_cast<std::vector<T> *>(p))[i]; },
            nullptr, nullptr};
  }
};

// ---- Tabellen ----

struct bb_dbg_file_   { const char *name; const char *path; };   // Anzeige, voller Pfad
struct bb_dbg_mark_   { int line; unsigned short col; unsigned short file; };
struct bb_dbg_local_  { const char *name; bb_dbg_type_fn_ type; };
struct bb_dbg_global_ { const char *name; bb_dbg_type_fn_ type; const void *at; };
struct bb_dbg_func_   { const char *name; const bb_dbg_local_ *vars; int nvars; };   // name "" = Hauptprogramm

struct bb_dbg_program_ {
  const bb_dbg_mark_          *marks;   int nmarks;
  std::atomic<unsigned char>  *stops;   // je Marke ein Byte, 0 = weiter
  const bb_dbg_file_          *files;   int nfiles;
  const bb_dbg_global_        *globals; int nglobals;   // auch die Dim-Felder
  const bb_dbg_global_        *consts;  int nconsts;
  const bb_dbg_struct_ *const *types;   int ntypes;
};

// Stehen am Ende des erzeugten Programms
extern std::atomic<unsigned char> bb_dbg_stops_[];
extern const bb_dbg_program_      bb_dbg_tables_;

// ---- Rahmen und Marken ----

struct bb_dbg_frame_;
inline bb_dbg_frame_ *bb_dbg_top_ = nullptr;   // der innerste Aufruf

struct bb_dbg_frame_ {
  const bb_dbg_func_ *func;
  void *const        *vars;        // Adressen zu func->vars
  bb_dbg_frame_      *up;          // der Aufrufer
  int                 depth;       // Zahl der Aufrufer, 0 = Hauptprogramm
  // volatile: sonst faellt die Nummer weg, sobald die naechste Marke sie
  // ueberschreibt, und ein Absturz dazwischen nennt die falsche Zeile
  volatile int        mark = -1;

  bb_dbg_frame_(const bb_dbg_func_ &f, void *const *v)
      : func(&f), vars(v), up(bb_dbg_top_), depth(up ? up->depth + 1 : 0) {
    bb_dbg_top_ = this;
  }
  ~bb_dbg_frame_() { bb_dbg_top_ = up; }
  bb_dbg_frame_(const bb_dbg_frame_ &) = delete;
  bb_dbg_frame_ &operator=(const bb_dbg_frame_ &) = delete;
};

// Eine Marke, deren Byte gesetzt ist (bb_debug.cpp)
[[gnu::cold]] void bb_dbg_hit_();

#define BB_ST(n)                                                                     \
  (bb_fr_.mark = (n),                                                                \
   __builtin_expect(bb_dbg_stops_[n].load(std::memory_order_relaxed), 0) ? bb_dbg_hit_() : void())
// Nur der Ort, ohne Halt: die Bedingung einer Schleife gehoert nach dem
// Durchlauf wieder zur Zeile von While oder For
#define BB_AT(n) ((void)(bb_fr_.mark = (n)))

// Erste Zeile von main(): meldet den Debugger bei der Laufzeit an und verbindet
// sich mit der IDE, wenn sie das Programm gestartet hat
void bb_dbg_start_();

// blitzcc -monolithic: ohne fertige Laufzeit gehoert der Debugger zum Programm
#ifndef BB_PREBUILT_RUNTIME
#include "bb_debug.cpp"
#endif

#endif // BLITZNEXT_BB_DEBUG_H
