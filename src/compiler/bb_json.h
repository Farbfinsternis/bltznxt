#ifndef BLITZNEXT_BB_JSON_H
#define BLITZNEXT_BB_JSON_H

// JSON lesen - klein, ohne Abhaengigkeit, mit Grenzen. Fuer den glTF-Lader und
// den Debugger (bb_debug.cpp).

#include <charconv>
#include <cstddef>
#include <cstring>
#include <string>
#include <utility>
#include <vector>

struct bb_Json_ {
  enum Kind { Null, Bool, Num, Str, Arr, Obj };
  Kind        kind = Null;
  bool        b    = false;
  double      num  = 0;
  std::string str;
  std::vector<bb_Json_>                         arr;
  std::vector<std::pair<std::string, bb_Json_>> obj;

  static const bb_Json_& none() { static const bb_Json_ n; return n; }
  const bb_Json_& operator[](const char* key) const {
    if (kind == Obj)
      for (const auto& kv : obj) if (kv.first == key) return kv.second;
    return none();
  }
  // int, nicht size_t: sonst passt die Literal-0 auch auf const char*.
  const bb_Json_& operator[](int i) const {
    return (kind == Arr && i >= 0 && static_cast<size_t>(i) < arr.size()) ? arr[i] : none();
  }
  bool   has() const { return kind != Null; }
  size_t size() const { return kind == Arr ? arr.size() : 0; }
  double n(double def = 0) const { return kind == Num ? num : def; }
  int    i(int def = -1) const { return kind == Num ? static_cast<int>(num) : def; }
  bool   t(bool def = false) const { return kind == Bool ? b : def; }
};

struct bb_JsonIn_ {
  const char* p;
  const char* e;
  int         depth = 0;

  void ws() { while (p < e && (*p == ' ' || *p == '\t' || *p == '\n' || *p == '\r')) ++p; }
  bool lit(const char* w) {
    const size_t n = std::strlen(w);
    if (static_cast<size_t>(e - p) < n || std::memcmp(p, w, n)) return false;
    p += n;
    return true;
  }
  static void utf8(std::string& o, unsigned c) {
    if (c < 0x80)         o += static_cast<char>(c);
    else if (c < 0x800) { o += static_cast<char>(0xC0 | (c >> 6)); o += static_cast<char>(0x80 | (c & 63)); }
    else if (c < 0x10000) {
      o += static_cast<char>(0xE0 | (c >> 12));
      o += static_cast<char>(0x80 | ((c >> 6) & 63));
      o += static_cast<char>(0x80 | (c & 63));
    } else {
      o += static_cast<char>(0xF0 | (c >> 18));
      o += static_cast<char>(0x80 | ((c >> 12) & 63));
      o += static_cast<char>(0x80 | ((c >> 6) & 63));
      o += static_cast<char>(0x80 | (c & 63));
    }
  }
  bool hex4(unsigned& c) {
    if (e - p < 4) return false;
    c = 0;
    for (int k = 0; k < 4; ++k) {
      const char h = *p++;
      c <<= 4;
      if (h >= '0' && h <= '9')      c |= h - '0';
      else if (h >= 'a' && h <= 'f') c |= h - 'a' + 10;
      else if (h >= 'A' && h <= 'F') c |= h - 'A' + 10;
      else return false;
    }
    return true;
  }
  bool string(std::string& o) {
    if (p >= e || *p != '"') return false;
    ++p;
    while (p < e && *p != '"') {
      const char c = *p++;
      if (c != '\\') { o += c; continue; }
      if (p >= e) return false;
      switch (*p++) {
        case '"':  o += '"';  break;
        case '\\': o += '\\'; break;
        case '/':  o += '/';  break;
        case 'b':  o += '\b'; break;
        case 'f':  o += '\f'; break;
        case 'n':  o += '\n'; break;
        case 'r':  o += '\r'; break;
        case 't':  o += '\t'; break;
        case 'u': {
          unsigned c1;
          if (!hex4(c1)) return false;
          if (c1 >= 0xD800 && c1 < 0xDC00 && e - p >= 6 && p[0] == '\\' && p[1] == 'u') {
            p += 2;
            unsigned c2;
            if (!hex4(c2)) return false;
            if (c2 >= 0xDC00 && c2 < 0xE000) {
              c1 = 0x10000 + ((c1 - 0xD800) << 10) + (c2 - 0xDC00);
            } else {
              utf8(o, c1);
              c1 = c2;
            }
          }
          utf8(o, c1);
          break;
        }
        default: return false;
      }
    }
    if (p >= e) return false;
    ++p;
    return true;
  }
  bool value(bb_Json_& v) {
    ws();
    if (p >= e || depth > 200) return false;
    ++depth;
    bool ok = true;
    if (*p == '{') {
      v.kind = bb_Json_::Obj;
      ++p;
      ws();
      if (p < e && *p == '}') { ++p; }
      else for (;;) {
        ws();
        std::string k;
        if (!string(k)) { ok = false; break; }
        ws();
        if (p >= e || *p != ':') { ok = false; break; }
        ++p;
        v.obj.emplace_back(std::move(k), bb_Json_());
        if (!value(v.obj.back().second)) { ok = false; break; }
        ws();
        if (p < e && *p == ',') { ++p; continue; }
        if (p < e && *p == '}') { ++p; break; }
        ok = false;
        break;
      }
    } else if (*p == '[') {
      v.kind = bb_Json_::Arr;
      ++p;
      ws();
      if (p < e && *p == ']') { ++p; }
      else for (;;) {
        v.arr.emplace_back();
        if (!value(v.arr.back())) { ok = false; break; }
        ws();
        if (p < e && *p == ',') { ++p; continue; }
        if (p < e && *p == ']') { ++p; break; }
        ok = false;
        break;
      }
    } else if (*p == '"') {
      v.kind = bb_Json_::Str;
      ok = string(v.str);
    } else if (lit("true"))  { v.kind = bb_Json_::Bool; v.b = true;  }
    else if (lit("false"))   { v.kind = bb_Json_::Bool; v.b = false; }
    else if (lit("null"))    { v.kind = bb_Json_::Null; }
    else {
      // from_chars haengt nicht vom Gebietsschema ab (kein Dezimalkomma).
      v.kind = bb_Json_::Num;
      const char* s = p;
      if (s < e && *s == '-') ++s;
      auto r = std::from_chars(s, e, v.num);
      if (r.ec != std::errc() || r.ptr == s) ok = false;
      else { if (*p == '-') v.num = -v.num; p = r.ptr; }
    }
    --depth;
    return ok;
  }
};

inline bool bb_json_parse_(const char* s, size_t n, bb_Json_& out) {
  bb_JsonIn_ in{ s, s + n };
  if (n >= 3 && static_cast<unsigned char>(s[0]) == 0xEF &&
      static_cast<unsigned char>(s[1]) == 0xBB && static_cast<unsigned char>(s[2]) == 0xBF)
    in.p += 3;                                  // UTF-8-BOM
  if (!in.value(out)) return false;
  in.ws();
  return in.p == in.e;
}

#endif // BLITZNEXT_BB_JSON_H
