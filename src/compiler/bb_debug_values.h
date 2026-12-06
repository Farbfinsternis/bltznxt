#ifndef BLITZNEXT_BB_DEBUG_VALUES_H
#define BLITZNEXT_BB_DEBUG_VALUES_H

// Werte im Debugger (DEBUGGER.md, DB3): zeigen, aufklappen, aendern, und kleine
// Ausdruecke wie held\ziel\leben oder welt(x, y + 1). Nur fuer bb_debug.cpp.
//
// Alles hier laeuft im zweiten Thread, waehrend der Hauptthread an einer Marke
// steht. Nichts ruft Code des Programms auf: Nachsehen aendert nichts.

#include <charconv>
#include <climits>
#include <cmath>
#include <string>
#include <vector>

#include "bb_debug.h"
#include "bb_path.h"   // bb_utf8_

namespace {

// Ein Wert mit Adresse. Ein Objekt aus der Liste seines Type steht in keiner
// Variablen: dort ist object gesetzt und at das Objekt selbst.
struct Value {
  const bb_dbg_type_   *type = nullptr;
  void                 *at = nullptr;
  const bb_dbg_struct_ *object = nullptr;
  std::string           expr;       // so heisst er im Quelltext; leer: gar nicht
  std::string           index;      // Dim: die schon gewaehlten Indizes, "3, 5"
  bool                  fixed = false;   // Const
};

// Was sich aufklappen laesst. Die Nummer gilt, bis das Programm weiterlaeuft.
struct Node {
  enum What { Locals, Globals, Consts, Types, List, Object, Array } what;
  const bb_dbg_frame_  *frame = nullptr;   // Locals
  const bb_dbg_struct_ *type = nullptr;    // List, Object
  Value                 value;             // Object: at ist das Objekt; Array
};
std::vector<Node> nodes;

int open_node(Node n) {
  nodes.push_back(std::move(n));
  return static_cast<int>(nodes.size());
}

// ---- Schreibweise ----

std::string lower(std::string s) {
  for (char &c : s) if (c >= 'A' && c <= 'Z') c = static_cast<char>(c - 'A' + 'a');
  return s;
}

std::string suffix(const bb_dbg_type_ &t) {
  switch (t.kind) {
    case bb_dbg_kind_::Float:  return "#";
    case bb_dbg_kind_::String: return "$";
    case bb_dbg_kind_::Object: return std::string(".") + t.type->name;
    case bb_dbg_kind_::Fixed:
    case bb_dbg_kind_::Dim:    return suffix(t.elem());
    default:                   return "";
  }
}

std::string type_name(const bb_dbg_type_ &t) {
  switch (t.kind) {
    case bb_dbg_kind_::Int:    return "Int";
    case bb_dbg_kind_::Float:  return "Float";
    case bb_dbg_kind_::String: return "String";
    case bb_dbg_kind_::Object: return t.type->name;
    case bb_dbg_kind_::Fixed:  return type_name(t.elem()) + "[]";
    case bb_dbg_kind_::Dim:    break;
  }
  const bb_dbg_type_ *e = &t;
  while (e->kind == bb_dbg_kind_::Dim) e = &e->elem();
  return type_name(*e) + "()";
}

// UTF-8, nicht laenger als max Bytes, nie mitten in einem Zeichen geschnitten
std::string cut(std::string s, size_t max) {
  if (s.size() <= max) return s;
  while (max > 0 && (static_cast<unsigned char>(s[max]) & 0xC0) == 0x80) --max;
  return s.substr(0, max) + "...";
}

constexpr size_t kMaxText = 10000;   // was die IDE von einem String zeigt

std::string scalar_text(const bb_dbg_type_ &t, const void *at, size_t max = kMaxText) {
  if (t.kind == bb_dbg_kind_::Int)   return bb_Str(*static_cast<const int *>(at));
  if (t.kind == bb_dbg_kind_::Float) return bb_Str(static_cast<double>(*static_cast<const float *>(at)));
  return "\"" + cut(bb_utf8_(*static_cast<const bbString *>(at)), max) + "\"";
}

bool is_scalar(const bb_dbg_type_ &t) {
  return t.kind == bb_dbg_kind_::Int || t.kind == bb_dbg_kind_::Float || t.kind == bb_dbg_kind_::String;
}

// Ein Objekt auf einen Blick: {leben = 3, name$ = "Bob", ...}
std::string preview(const bb_dbg_struct_ &s, void *object) {
  std::string out;
  for (int i = 0; i < s.nfields; ++i) {
    const bb_dbg_type_ &t = s.fields[i].type();
    if (!is_scalar(t)) continue;
    if (out.size() > 60) { out += ", ..."; break; }
    if (!out.empty()) out += ", ";
    out += s.fields[i].name + suffix(t) + " = " + scalar_text(t, s.fields[i].at(object), 24);
  }
  return "{" + out + "}";
}

// Die Grenzen wie im Quelltext: Dim welt(255, 255), Local a[3]
std::string bounds(const bb_dbg_type_ &t, void *at) {
  if (t.kind == bb_dbg_kind_::Fixed) return "[" + std::to_string(static_cast<long>(t.size(at)) - 1) + "]";
  std::string out;
  for (const bb_dbg_type_ *d = &t; d->kind == bb_dbg_kind_::Dim; d = &d->elem()) {
    const size_t n = d->size(at);
    if (n == 0) return "not dimensioned";   // vor dem Dim
    out += (out.empty() ? "" : ", ") + std::to_string(n - 1);
    at = d->at(at, 0);
  }
  return "(" + out + ")";
}

// ---- Aufklappen ----

// Das lebende Objekt hinter einem Wert oder nullptr
void *object_of(const Value &v, const bb_dbg_struct_ *&s) {
  if (v.object) { s = v.object; return v.at; }
  if (v.type->kind != bb_dbg_kind_::Object) return nullptr;
  s = v.type->type;
  return v.type->object(v.at);
}

bool is_array(const Value &v) {
  return v.type && (v.type->kind == bb_dbg_kind_::Fixed || v.type->kind == bb_dbg_kind_::Dim);
}

Value element(const Value &a, size_t i) {
  Value v;
  v.type = &a.type->elem();
  v.at = a.type->at(a.at, i);
  v.expr = a.expr;
  if (a.type->kind == bb_dbg_kind_::Fixed) {
    if (!v.expr.empty()) v.expr += "[" + std::to_string(i) + "]";
    return v;
  }
  v.index = a.index + (a.index.empty() ? "" : ", ") + std::to_string(i);
  if (v.type->kind != bb_dbg_kind_::Dim) {
    if (!v.expr.empty()) v.expr += "(" + v.index + ")";
    v.index.clear();
  }
  return v;
}

Value field(const bb_dbg_struct_ &s, void *object, int i, const std::string &owner) {
  Value v;
  v.type = &s.fields[i].type();
  v.at = s.fields[i].at(object);
  if (!owner.empty()) v.expr = owner + "\\" + s.fields[i].name;
  return v;
}

size_t alive(const bb_dbg_struct_ &s) {
  size_t n = 0;
  for (void *o = s.first(); o; o = s.next(o)) ++n;
  return n;
}

bool is_indexed(const Node &n) { return n.what == Node::List || n.what == Node::Array; }

// Verdeckt ein Local dieses Aufrufs das Global?
bool shadowed(const bb_dbg_frame_ *f, const char *name) {
  for (int i = 0; f && i < f->func->nvars; ++i)
    if (lower(f->func->vars[i].name) == lower(name)) return true;
  return false;
}

// Ruft see(name, wert) fuer die Eintraege from bis to - 1 auf, bis es false gibt.
// Types hat eigene Zeilen und kommt hier nicht vor.
template <class F>
void each(const Node &n, size_t from, size_t to, F see) {
  auto table = [&](const bb_dbg_global_ *t, int count, bool fixed) {
    for (size_t i = from; i < to && i < static_cast<size_t>(count); ++i) {
      Value v;
      v.type = &t[i].type();
      v.at = const_cast<void *>(t[i].at);   // ein Const aendert set_value nie
      if (!shadowed(n.frame, t[i].name)) v.expr = t[i].name;
      v.fixed = fixed;
      if (!see(t[i].name + suffix(*v.type), v)) return;
    }
  };
  switch (n.what) {
    case Node::Locals:
      for (size_t i = from; i < to && i < static_cast<size_t>(n.frame->func->nvars); ++i) {
        Value v;
        v.type = &n.frame->func->vars[i].type();
        v.at = n.frame->vars[i];
        v.expr = n.frame->func->vars[i].name;
        if (!see(v.expr + suffix(*v.type), v)) return;
      }
      break;
    case Node::Globals: table(bb_dbg_tables_.globals, bb_dbg_tables_.nglobals, false); break;
    case Node::Consts:  table(bb_dbg_tables_.consts, bb_dbg_tables_.nconsts, true); break;
    case Node::Types:   break;
    case Node::List: {
      size_t i = 0;
      for (void *o = n.type->first(); o && i < to; o = n.type->next(o), ++i) {
        if (i < from) continue;
        Value v;
        v.object = n.type;
        v.at = o;
        if (!see(std::to_string(i + 1), v)) return;
      }
      break;
    }
    case Node::Object:
      for (size_t i = from; i < to && i < static_cast<size_t>(n.type->nfields); ++i) {
        const Value v = field(*n.type, n.value.at, static_cast<int>(i), n.value.expr);
        if (!see(n.type->fields[i].name + suffix(*v.type), v)) return;
      }
      break;
    case Node::Array: {
      const Value &a = n.value;
      const size_t count = a.type->size(a.at);
      for (size_t i = from; i < to && i < count; ++i) {
        const Value v = element(a, i);
        const std::string k = std::to_string(i);
        std::string name = "[" + k + "]";
        if (a.type->kind == bb_dbg_kind_::Dim)
          name = "(" + a.index + (a.index.empty() ? "" : ", ") + k +
                 (v.type->kind == bb_dbg_kind_::Dim ? ", ...)" : ")");
        if (!see(name, v)) return;
      }
      break;
    }
  }
}

// ---- Aendern ----

std::string trimmed(const std::string &s) {
  const size_t a = s.find_first_not_of(" \t\r\n"), b = s.find_last_not_of(" \t\r\n");
  return a == std::string::npos ? "" : s.substr(a, b - a + 1);
}

// Ganze Zahl wie im Quelltext: 42, -1, $ff, %101, True, False
bool parse_int(const std::string &text, int &out) {
  std::string s = trimmed(text);
  if (lower(s) == "true")  { out = 1; return true; }
  if (lower(s) == "false") { out = 0; return true; }
  if (!s.empty() && s[0] == '+') s.erase(0, 1);
  const int base = s.empty() ? 10 : s[0] == '$' ? 16 : s[0] == '%' ? 2 : 10;
  const char *p = s.data() + (base != 10), *e = s.data() + s.size();
  int i = 0;
  unsigned u = 0;
  const auto r = base == 10 ? std::from_chars(p, e, i) : std::from_chars(p, e, u, base);
  if (r.ec != std::errc() || r.ptr != e) return false;   // out bleibt, wie es war
  out = base == 10 ? i : static_cast<int>(u);
  return true;
}

bool parse_float(const std::string &text, float &out) {
  std::string s = trimmed(text);
  if (!s.empty() && s[0] == '+') s.erase(0, 1);
  float f = 0;
  const auto r = std::from_chars(s.data(), s.data() + s.size(), f);
  if (r.ec == std::errc() && r.ptr == s.data() + s.size() && std::isfinite(f)) { out = f; return true; }
  int i;
  if (!parse_int(s, i)) return false;
  out = static_cast<float>(i);
  return true;
}

bbString from_utf8(const std::string &s) {
#ifdef _WIN32
  return bb_narrow_from_(bb_wide_from_(s, CP_UTF8), CP_ACP);
#else
  return bb_ansi_from_utf8_(s);
#endif
}

// Zahlen und Texte; ein Objekt nur auf Null. Liefert den Fehler oder "".
std::string set_value(const Value &v, const std::string &text) {
  if (v.fixed) return "A constant cannot be changed";
  if (v.object) return "Only a variable can be changed";
  switch (v.type->kind) {
    case bb_dbg_kind_::Int:
      return parse_int(text, *static_cast<int *>(v.at)) ? "" : "Not a whole number";
    case bb_dbg_kind_::Float:
      return parse_float(text, *static_cast<float *>(v.at)) ? "" : "Not a number";
    case bb_dbg_kind_::String: {
      // Mit oder ohne Anfuehrungszeichen; aussen gehoeren sie nicht zum Text
      const std::string s = trimmed(text);
      const bool in_quotes = s.size() >= 2 && s.front() == '"' && s.back() == '"';
      *static_cast<bbString *>(v.at) = from_utf8(in_quotes ? s.substr(1, s.size() - 2) : text);
      return "";
    }
    case bb_dbg_kind_::Object:
      if (lower(trimmed(text)) != "null") return "An object variable can only be set to Null";
      v.type->clear(v.at);
      return "";
    default:
      return "Set the elements one by one";
  }
}

// ---- Ausdruecke ----

// Namen, \feld, feld(i, j), a[i]; als Index auch Summen und Differenzen. Keine
// Funktionen: ein Blick auf einen Wert darf das Programm nicht veraendern.
struct Expression {
  const std::string   &s;
  const bb_dbg_frame_ *frame;
  size_t               p = 0;
  int                  depth = 0;
  std::string          error;

  bool fail(const std::string &why) { if (error.empty()) error = why; return false; }
  void ws() { while (p < s.size() && (s[p] == ' ' || s[p] == '\t')) ++p; }
  bool take(char c) {
    ws();
    if (p >= s.size() || s[p] != c) return false;
    ++p;
    return true;
  }
  static bool letter(char c) { return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_'; }
  static bool digit(char c) { return c >= '0' && c <= '9'; }

  bool name(std::string &out) {
    ws();
    const size_t a = p;
    if (p < s.size() && letter(s[p])) while (p < s.size() && (letter(s[p]) || digit(s[p]))) ++p;
    out = s.substr(a, p - a);
    if (out.empty()) return fail("Name expected");
    // Die Endung sagt nichts Neues: x#, name$, held.Gegner
    if (p < s.size() && (s[p] == '%' || s[p] == '#' || s[p] == '$')) ++p;
    else if (p + 1 < s.size() && s[p] == '.' && letter(s[p + 1]))
      for (++p; p < s.size() && (letter(s[p]) || digit(s[p]));) ++p;
    return true;
  }

  // Erst der Aufruf, dann die Globals und Konstanten
  bool variable(const std::string &want, Value &v) {
    const std::string key = lower(want);
    bool found = false;
    auto look = [&](Node::What what) {
      Node n;
      n.what = what;
      n.frame = frame;
      if (found || (what == Node::Locals && !frame)) return;
      each(n, 0, SIZE_MAX, [&](const std::string &, const Value &x) {
        if (lower(x.expr) != key) return true;
        v = x;
        found = true;
        return false;
      });
    };
    look(Node::Locals);
    look(Node::Globals);
    look(Node::Consts);
    return found || fail("No variable here: " + want);
  }

  bool term(long long &out) {
    ws();
    if (take('-')) { if (!term(out)) return false; out = -out; return true; }
    if (p < s.size() && digit(s[p])) {
      int n = 0;
      const auto r = std::from_chars(s.data() + p, s.data() + s.size(), n);
      if (r.ec != std::errc()) return fail("Number too large");
      p = static_cast<size_t>(r.ptr - s.data());
      out = n;
      return true;
    }
    Value v;
    if (!value(v)) return false;
    if (!v.type || v.type->kind != bb_dbg_kind_::Int) return fail("An index must be a whole number");
    out = *static_cast<const int *>(v.at);
    return true;
  }

  bool index(Value &a) {
    if (++depth > 20) return fail("Too deeply nested");
    long long sum = 0, t = 0;
    if (!term(sum)) return false;
    for (;;) {
      if (take('+'))      { if (!term(t)) return false; sum += t; }
      else if (take('-')) { if (!term(t)) return false; sum -= t; }
      else break;
    }
    --depth;
    if (sum < 0 || static_cast<unsigned long long>(sum) >= a.type->size(a.at)) return fail("Array index out of bounds");
    a = element(a, static_cast<size_t>(sum));
    return true;
  }

  bool value(Value &v) {
    std::string n;
    if (!name(n) || !variable(n, v)) return false;
    for (;;) {
      if (take('\\')) {
        const bb_dbg_struct_ *t = nullptr;
        if (is_array(v) || is_scalar(*v.type)) return fail("Not an object");
        void *o = object_of(v, t);
        if (!o) return fail("Object does not exist");
        if (!name(n)) return false;
        int i = 0;
        while (i < t->nfields && lower(t->fields[i].name) != lower(n)) ++i;
        if (i == t->nfields) return fail(std::string("No such field in ") + t->name + ": " + n);
        v = field(*t, o, i, v.expr);
      } else if (take('[')) {
        if (v.type->kind != bb_dbg_kind_::Fixed) return fail("Not an array: " + n);
        if (!index(v)) return false;
        if (!take(']')) return fail("] expected");
      } else if (take('(')) {
        if (v.type->kind != bb_dbg_kind_::Dim) return fail("Not an array: " + n);
        do {
          if (v.type->kind != bb_dbg_kind_::Dim) return fail("Too many dimensions");
          if (!index(v)) return false;
        } while (take(','));
        if (!take(')')) return fail(") expected");
        if (v.type->kind == bb_dbg_kind_::Dim) return fail("Not enough dimensions");
      } else {
        return true;
      }
    }
  }

  bool whole(Value &v) {
    if (s.size() > 1000) return fail("Expression too long");
    if (!value(v)) return false;
    ws();
    return p == s.size() || fail("Only variables, fields and array elements can be shown");
  }
};

} // namespace

#endif // BLITZNEXT_BB_DEBUG_VALUES_H
