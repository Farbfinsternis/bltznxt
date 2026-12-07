#ifndef BLITZNEXT_BB_STRING_H
#define BLITZNEXT_BB_STRING_H

#include <iostream>
#include <string>
#include <algorithm>
#include <cctype>   // toupper, tolower
#include <cstdio>   // snprintf
#include <cstdlib>  // atoi, atof (String -> Zahl wie in der Referenz)
#include <cmath>
#include <cstring>  // strchr
#include <limits>

#include "bb_numconv.h" // bb_FloatToStr_, bb_FloatToInt_

// ============================================================
//  BlitzNext String Runtime  —  bb_string.h
//
//  Blitz3D string indices are 1-based throughout.
// ============================================================

typedef std::string bbString;

// Steht in bb_system.h, das erst nach diesem Header kommt.
[[noreturn]] void bb_RuntimeError(const bbString &msg);   // bb_system.h; endet mit exit(1)

// Was die Laufzeit dem Debugger meldet (bb_debug.cpp). Nur ein Debug-Bau setzt
// bb_debugger_; ein Release-Bau kostet es einen Vergleich.
struct bb_debugger_hooks_ {
  std::string (*error)(const std::string &msg);   // die ganze Ausgabe, mit Datei und Zeile;
                                                  // haelt vorher an, wenn die IDE verbunden ist
  bool (*log)(const std::string &text);           // DebugLog; false: niemand hoert zu
  void (*stop)();                                 // Stop
  void (*stats)();                                // RuntimeStats
  void (*tick)();                                 // solange das Programm wartet; nullptr ohne IDE
  bool fullscreen;                                // die Sitzung darf ins Vollbild
};
inline bb_debugger_hooks_ *bb_debugger_ = nullptr;
inline bool bb_debugged_() { return bb_debugger_ && bb_debugger_->tick; }   // eine IDE ist dran

// Solange der Debugger das Programm anhaelt: Begin und End rahmen den Halt,
// Wait kommt dazwischen alle paar Millisekunden. false: der Nutzer hat das
// Fenster geschlossen. Front, kurz vor End: das Fenster gleich hinter das
// vorderste stellen. Gesetzt von bb_input.h.
enum class bb_halt_ { Begin, Wait, Front, End };
inline bool (*bb_halt_hook_)(bb_halt_) = nullptr;
inline long long bb_halted_ms_ = 0;    // so lange stand das Programm: MilliSecs und Timer auch
inline bool      bb_crashed_ = false;  // Zugriffsfehler, Stapelueberlauf: nichts mehr anfassen

// Pruefungen aus bbruntime/bbstring.cpp (CHKPOS, CHKOFF). Das Original
// wirft sie auch ohne Debug; das Programm endet dort mit dieser Meldung
// (BUG-226).
inline void bb_chkpos_(int n) {
    if (n < 0) bb_RuntimeError("parameter must be positive");
}
inline void bb_chkoff_(int n) {
    if (n <= 0) bb_RuntimeError("parameter must be greater than 0");
}

// Not auf einem String: Vergleich mit "0" (BUG-108, die Zahlenfassungen
// stehen in bb_math.h).
inline int bb_not_(const bbString &s) { return s == "0"; }
inline int bb_not_(const char *s) { return bbString(s) == "0"; }

// ---- String conversion ----

inline bbString bb_Str(int n)    { return std::to_string(n); }

// Blitz3D rechnet mit float; ein double (etwa aus "^") wird vorher gewandelt.
inline bbString bb_Str(double f) { return bb_FloatToStr_(static_cast<float>(f)); }

// In Blitz3D a "+" with a string on either side makes the whole expression a
// string and casts the other side to string (compiler/exprnode.cpp,
// ArithExprNode::semant). These overloads give the generated C++ the same rule,
// so "Score: " + n behaves as it does in Blitz3D. Vergleiche folgen derselben
// Regel und stehen gleich darunter (BUG-79); die uebrigen Operatoren bleiben
// auf Zeichenketten mit Absicht unaufgeloest — Blitz3D lehnt sie ebenfalls ab.
inline bbString operator+(const bbString &s, int n)    { return s + bb_Str(n); }
inline bbString operator+(int n, const bbString &s)    { return bb_Str(n) + s; }
inline bbString operator+(const bbString &s, float f)  { return s + bb_Str((double)f); }
inline bbString operator+(float f, const bbString &s)  { return bb_Str((double)f) + s; }
inline bbString operator+(const bbString &s, double f) { return s + bb_Str(f); }
inline bbString operator+(double f, const bbString &s) { return bb_Str(f) + s; }

// ---- Vergleiche mit gemischten Typen (BUG-79) ------------------------------
//
// Steht auf EINER Seite eines Vergleichs eine Zeichenkette, so vergleicht
// Blitz3D BEIDE Seiten als Zeichenkette. Die Referenz bestimmt dafuer in
// RelExprNode::semant (compiler/exprnode.cpp) einen gemeinsamen Vergleichstyp
// und castet beide Seiten darauf: String schlaegt Float schlaegt Int, also
// dieselbe Stufenfolge wie bei der Arithmetik.
//
// Am laufenden Original gemessen (2026-09-10), weil die Richtung sonst leicht
// falsch herum geraet: 9 < "10" ist FALSCH und "9" > 10 ist WAHR - verglichen
// wird "9" gegen "10", nicht 9 gegen 10. Ebenso ist 10 = "10.0" falsch und
// 2.0 < "12" falsch. Verglichen wird zeichenweise, mit Unterscheidung von
// Gross und Klein ("A" < "a") und vorzeichenlos (Chr(200) > "A") - beides tut
// std::string von sich aus.
//
// Wie bei den operator+ darueber steht die Regel in der Runtime und nicht im
// Emitter: der Emitter kennt den Typ eines Ausdrucks nicht, die
// Ueberladungsaufloesung schon. Der erzeugte C++-Text bleibt dadurch Zeichen
// fuer Zeichen derselbe; es uebersetzt nur, was bisher gar nicht uebersetzte.
//
// Umgewandelt wird ueber dasselbe bb_Str() wie beim Verketten. Damit stimmt
// der Vergleich mit unserer eigenen Ausgabe ueberein, und er wird zusammen mit
// BUG-68 richtig: das Original schreibt Str(1.0) als "1.0", wir als "1",
// weshalb 1.0 = "1" bei uns wahr und im Original falsch ist. Das ist die
// bekannte Abweichung der Zahlformatierung, kein zweiter Befund.

inline bool operator==(const bbString &s, int n)    { return s == bb_Str(n); }
inline bool operator==(int n, const bbString &s)    { return bb_Str(n) == s; }
inline bool operator==(const bbString &s, float f)  { return s == bb_Str((double)f); }
inline bool operator==(float f, const bbString &s)  { return bb_Str((double)f) == s; }
inline bool operator==(const bbString &s, double f) { return s == bb_Str(f); }
inline bool operator==(double f, const bbString &s) { return bb_Str(f) == s; }

inline bool operator!=(const bbString &s, int n)    { return s != bb_Str(n); }
inline bool operator!=(int n, const bbString &s)    { return bb_Str(n) != s; }
inline bool operator!=(const bbString &s, float f)  { return s != bb_Str((double)f); }
inline bool operator!=(float f, const bbString &s)  { return bb_Str((double)f) != s; }
inline bool operator!=(const bbString &s, double f) { return s != bb_Str(f); }
inline bool operator!=(double f, const bbString &s) { return bb_Str(f) != s; }

inline bool operator< (const bbString &s, int n)    { return s <  bb_Str(n); }
inline bool operator< (int n, const bbString &s)    { return bb_Str(n) <  s; }
inline bool operator< (const bbString &s, float f)  { return s <  bb_Str((double)f); }
inline bool operator< (float f, const bbString &s)  { return bb_Str((double)f) <  s; }
inline bool operator< (const bbString &s, double f) { return s <  bb_Str(f); }
inline bool operator< (double f, const bbString &s) { return bb_Str(f) <  s; }

inline bool operator> (const bbString &s, int n)    { return s >  bb_Str(n); }
inline bool operator> (int n, const bbString &s)    { return bb_Str(n) >  s; }
inline bool operator> (const bbString &s, float f)  { return s >  bb_Str((double)f); }
inline bool operator> (float f, const bbString &s)  { return bb_Str((double)f) >  s; }
inline bool operator> (const bbString &s, double f) { return s >  bb_Str(f); }
inline bool operator> (double f, const bbString &s) { return bb_Str(f) >  s; }

inline bool operator<=(const bbString &s, int n)    { return s <= bb_Str(n); }
inline bool operator<=(int n, const bbString &s)    { return bb_Str(n) <= s; }
inline bool operator<=(const bbString &s, float f)  { return s <= bb_Str((double)f); }
inline bool operator<=(float f, const bbString &s)  { return bb_Str((double)f) <= s; }
inline bool operator<=(const bbString &s, double f) { return s <= bb_Str(f); }
inline bool operator<=(double f, const bbString &s) { return bb_Str(f) <= s; }

inline bool operator>=(const bbString &s, int n)    { return s >= bb_Str(n); }
inline bool operator>=(int n, const bbString &s)    { return bb_Str(n) >= s; }
inline bool operator>=(const bbString &s, float f)  { return s >= bb_Str((double)f); }
inline bool operator>=(float f, const bbString &s)  { return bb_Str((double)f) >= s; }
inline bool operator>=(const bbString &s, double f) { return s >= bb_Str(f); }
inline bool operator>=(double f, const bbString &s) { return bb_Str(f) >= s; }

// ---- Implizite Umwandlung an Zuweisungsgrenzen (BUG-53) --------------------
//
// Blitz3D wandelt zwischen Integer, Float und String in BEIDE Richtungen um,
// wo ein Wert an einen bekannten Zieltyp geht: Zuweisung, Deklaration mit
// Initialisierung, Funktionsparameter und Return. Am Original gemessen sind
// alle sechs Richtungen an allen vier Stellen zulaessig; nur Objekte wandeln
// nie ("Illegal type conversion").
//
// Der Emitter kennt den ZIELTYP (aus der Deklaration bzw. der Signatur), aber
// nicht den Typ des Quellausdrucks. Deshalb sind diese Helfer ueber alle
// Quelltypen ueberladen, einschliesslich eines Durchreichers fuer den Fall,
// dass gar nichts umzuwandeln ist: der Emitter darf bedenkenlos wrappen, die
// Ueberladungsaufloesung entscheidet. Dieselbe Bauform wie die operator+ oben.
inline const bbString &bb_Str(const bbString &s) { return s; }

// String -> Zahl folgt der Referenz, die dafuer atoi/atof benutzt: fuehrender
// Zahlanteil zaehlt, der Rest wird ignoriert, gar keine Ziffer ergibt 0. Kein
// Fehler, keine Ausnahme. Das Sprach-Int() und Float() gehen seit BUG-82
// denselben Weg - siehe dort.
inline int bb_ToInt(const bbString &s) { return std::atoi(s.c_str()); }
inline int bb_ToInt(int n)             { return n; }
inline int bb_ToInt(float f)           { return bb_FloatToInt_(f); }
inline int bb_ToInt(double f)          { return bb_FloatToInt_(f); }

// BUG-61: integer contexts in conditions, subscripts and Dim bounds.
// StringConstNode and __bbStrToInt use atoi instead of rounding.
inline int bb_IntegerContext(const bbString &s) { return bb_ToInt(s); }
// constexpr: seit BUG-54 steht der Helfer auch in "Const A = 1 Or 2" und in
// der Groesse eines festen Arrays, beides konstante Ausdruecke in C++.
inline constexpr int bb_IntegerContext(int n) { return n; }
inline int bb_IntegerContext(double value) { return bb_FloatToInt_(value); }

inline float bb_ToFloat(const bbString &s) { return (float)bb_atof_(s.c_str()); }
inline float bb_ToFloat(int n)             { return (float)n; }
inline float bb_ToFloat(float f)           { return f; }
inline float bb_ToFloat(double f)          { return (float)f; }

// Eine Schleifengrenze ist KEIN Vergleich in diesem Sinn, obwohl der Emitter
// dafuer "<=" schreibt. Am Original gemessen (2026-09-10): "For i = 1 To '10'"
// laeuft zehnmal, waehrend "10" > "9" ein Zeichenkettenvergleich ist - die
// Grenze wird also zur Zahl gewandelt, nicht der Zaehler zur Zeichenkette.
// Gemessen ist auch, dass sie zur KOMMAZAHL wird: "To '3.7'" laeuft dreimal,
// "To 3.7" dagegen viermal, weil eine konstante Kommazahl auf den Zaehlertyp
// gerundet wird. Ein gewandelter String nimmt diesen Weg nicht.
//
// Ohne diesen Helfer haetten die Vergleichsueberladungen weiter oben aus einem
// lauten Uebersetzungsfehler ein stilles Falschergebnis gemacht: "For i = 1
// To '10'" haette einmal statt zehnmal gelaufen, weil "2" <= "10" falsch ist.
// Fuer Zahlen ist er ein reiner Durchreicher und aendert nichts - auch nicht
// den Typ, weshalb hier kein bb_ToFloat(int) steht.
inline int    bb_ToNum(int n)              { return n; }
inline float  bb_ToNum(float f)            { return f; }
inline double bb_ToNum(double f)           { return f; }
inline float  bb_ToNum(const bbString &s)  { return bb_ToFloat(s); }

// Ein "Case" ist ebenfalls kein Vergleich im Sinn der Ueberladungen oben,
// obwohl der Emitter dafuer "==" schreibt. Am Original gemessen (2026-09-10):
// der Case-Wert wird auf den Typ des SELECT-Ausdrucks gewandelt, nicht auf
// einen gemeinsamen Typ beider Seiten.
//   Select 10   : Case "010"  trifft   (Zeichenkette -> Zahl, atoi)
//   Select "9.0": Case 9      trifft NICHT ("9" gegen "9.0")
//   Select 1    : Case "1.7"  trifft   (atoi schneidet ab, es wird nicht gerundet)
//   Select 1.5# : Case "1.5"  trifft
//   Select "abc": Case 0      trifft NICHT
// Die dritte Zeile ist der Beleg, dass hier atoi und keine Rundung wirkt; die
// zweite, dass die Richtung am SELECT haengt und nicht am staerkeren Typ.
//
// Ohne diesen Helfer haetten die Vergleichsueberladungen "Select 10 : Case
// '010'" still am Default vorbeigefuehrt - vorher scheiterte diese Form
// wenigstens laut an C++. Zahl gegen Zahl bleibt Zeichen fuer Zeichen das,
// was der erzeugte Code vorher schon rechnete.
// Ein Float-Select vergleicht wie "=": mit NaN auf einer Seite trifft er,
// "Select n : Case 1" nimmt schon den ersten Case (gemessen, BUG-225). Die
// Helfer bb_eq_ in bb_math.h stehen erst hinter dieser Datei, daher hier
// dieselbe Regel ausgeschrieben.
template <class A, class B> inline bool bb_case_feq_(A s, B c) { return !(s < c) && !(s > c); }
inline bool bb_CaseEq(int s, int c)                        { return s == c; }
// Ein Kommawert trifft einen ganzzahligen Select nach Rundung: "Select 2 :
// Case 1.9" und "Case 2.5" treffen im Original (BUG-95).
inline bool bb_CaseEq(int s, float c)                      { return s == bb_ToInt(c); }
inline bool bb_CaseEq(int s, double c)                     { return s == bb_ToInt(c); }
inline bool bb_CaseEq(float s, int c)                      { return bb_case_feq_(s, c); }
inline bool bb_CaseEq(float s, float c)                    { return bb_case_feq_(s, c); }
inline bool bb_CaseEq(float s, double c)                   { return bb_case_feq_(s, c); }
inline bool bb_CaseEq(double s, int c)                     { return bb_case_feq_(s, c); }
inline bool bb_CaseEq(double s, float c)                   { return bb_case_feq_(s, c); }
inline bool bb_CaseEq(double s, double c)                  { return bb_case_feq_(s, c); }
inline bool bb_CaseEq(int s, const bbString &c)            { return s == bb_ToInt(c); }
inline bool bb_CaseEq(float s, const bbString &c)          { return bb_case_feq_(s, bb_ToFloat(c)); }
inline bool bb_CaseEq(double s, const bbString &c)         { return bb_case_feq_((float)s, bb_ToFloat(c)); }
inline bool bb_CaseEq(const bbString &s, int c)            { return s == bb_Str(c); }
inline bool bb_CaseEq(const bbString &s, float c)          { return s == bb_Str((double)c); }
inline bool bb_CaseEq(const bbString &s, double c)         { return s == bb_Str(c); }
inline bool bb_CaseEq(const bbString &s, const bbString &c){ return s == c; }

// Das Sprach-Int() und Float() sind DIESELBE Umwandlung wie an einer
// Zuweisungsgrenze, also genau bb_ToInt/bb_ToFloat (BUG-82). Vorher standen
// hier std::stoi und std::stof mit einem catch, der "[runtime] Int(): invalid
// value" auf stderr schrieb - eine Meldung, die das Original nicht kennt und
// die bei gueltigen Programmen erscheint: die BirdDemo erzeugt davon 42
// Zeilen, weil ihr Splineleser ueber Felder laeuft, die leer sein duerfen.
//
// Der Tausch ist aber nicht nur eine Frage der Ausgabe - die beiden Familien
// rechnen verschieden, an neun am Original gemessenen Stellen:
//
//   Int("99999999999")   Original 1215752191, stoi warf und lieferte 0
//   Int("2147483648")    Original -2147483648, stoi warf
//   Float("1e40")        Original unendlich, stof warf
//   Float("0x10")        Original 0, stof liest Hex und liefert 16
//   Float("nan")         Original 0, stof liefert NaN
//
// atoi/atof dieser Werkzeugkette treffen dagegen ALLE zehn Messwerte des
// Originals, den Ueberlauf eingeschlossen: dort laeuft die Ziffernaufsammlung
// modulo 2^32 um, statt wie stoi zu werfen oder wie strtol zu klemmen. Sie
// kennen ausserdem weder Hex noch "inf"/"nan" - dieselbe C89-Grammatik, die
// auch das Original annimmt.
inline int   bb_Int(const bbString &s)   { return bb_ToInt(s); }
inline float bb_Float(const bbString &s) { return bb_ToFloat(s); }
inline int      bb_Len(const bbString &s)   { return static_cast<int>(s.size()); }

// ---- Extraction ----

// Left(s, n) — first n characters
inline bbString bb_Left(const bbString &s, int n) {
    bb_chkpos_(n);
    if (n <= 0) return "";
    return s.substr(0, std::min(n, (int)s.size()));
}

// Right(s, n) — last n characters
inline bbString bb_Right(const bbString &s, int n) {
    bb_chkpos_(n);
    if (n <= 0) return "";
    int len = (int)s.size();
    return s.substr(std::max(0, len - n));
}

// Mid(s, pos) — from 1-based pos to end of string
inline bbString bb_Mid(const bbString &s, int pos) {
    bb_chkoff_(pos);
    int idx = pos - 1;
    if (idx >= (int)s.size()) return "";
    return s.substr(idx);
}

// Mid(s, pos, n) — n characters starting at 1-based pos. A negative n means
// "to the end", like the two-argument form: bbMid in bbruntime/bbstring.cpp
// takes substr(o) for every n < 0, and -1 is the default for the omitted
// length. Only n == 0 gives an empty string (BUG-114).
inline bbString bb_Mid(const bbString &s, int pos, int n) {
    bb_chkoff_(pos);
    if (n < 0) return bb_Mid(s, pos);
    if (n == 0) return "";
    int idx = pos - 1;
    if (idx >= (int)s.size()) return "";
    return s.substr(idx, n);
}

// ---- Search ----

// Instr(s, sub) — 1-based index of first occurrence, or 0
inline int bb_Instr(const bbString &s, const bbString &sub) {
    auto pos = s.find(sub);
    return pos == bbString::npos ? 0 : (int)pos + 1;
}

// Instr(s, sub, start) — search from 1-based start position
inline int bb_Instr(const bbString &s, const bbString &sub, int start) {
    bb_chkoff_(start);
    auto pos = s.find(sub, (size_t)(start - 1));
    return pos == bbString::npos ? 0 : (int)pos + 1;
}

// ---- Replace ----

// Replace(s, from, to) — replace all occurrences of from with to
inline bbString bb_Replace(bbString s, const bbString &from, const bbString &to) {
    if (from.empty()) return s;
    size_t pos = 0;
    while ((pos = s.find(from, pos)) != bbString::npos) {
        s.replace(pos, from.size(), to);
        pos += to.size();
    }
    return s;
}

// ---- Transformation ----

// Upper(s) / Lower(s) — case conversion
inline bbString bb_Upper(bbString s) {
    std::transform(s.begin(), s.end(), s.begin(),
                   [](unsigned char c){ return (char)std::toupper(c); });
    return s;
}

inline bbString bb_Lower(bbString s) {
    std::transform(s.begin(), s.end(), s.begin(),
                   [](unsigned char c){ return (char)std::tolower(c); });
    return s;
}

// Trim(s) — strip every invisible character from both ends. bbTrim in
// bbruntime/bbstring.cpp tests with isgraph(), so in the ASCII range 0..32
// and 127 go - including NUL, vertical tab and form feed, not only the four
// usual whitespace characters (BUG-115). For bytes >= 128 the original passes
// a negative char to isgraph() and reads outside the table; two runs gave
// different results. Decided 2026-09-16: those bytes count as visible and stay.
inline bool bb_trim_visible_(char c) {
    unsigned char u = static_cast<unsigned char>(c);
    return u > 32 && u != 127;
}

inline bbString bb_Trim(const bbString &s) {
    size_t start = 0, end = s.size();
    while (start < end && !bb_trim_visible_(s[start])) ++start;
    while (end > start && !bb_trim_visible_(s[end - 1])) --end;
    return s.substr(start, end - start);
}

// LSet(s, n) — left-aligned: pad with spaces on right, or truncate to n chars
inline bbString bb_LSet(const bbString &s, int n) {
    bb_chkpos_(n);
    if (n <= 0) return "";
    if ((int)s.size() >= n) return s.substr(0, n);
    return s + bbString(n - (int)s.size(), ' ');
}

// RSet(s, n) — right-aligned: pad with spaces on the left, or keep the last
// n chars. bbRSet in bbruntime/bbstring.cpp cuts with substr(size-n), so a
// right-aligned column keeps its end: RSet("abcdef",3) = "def" (BUG-113).
inline bbString bb_RSet(const bbString &s, int n) {
    bb_chkpos_(n);
    if (n <= 0) return "";
    if ((int)s.size() >= n) return s.substr(s.size() - n);
    return bbString(n - (int)s.size(), ' ') + s;
}

// ---- Character encoding ----

// Chr(n) — single-character string from ASCII code
inline bbString bb_Chr(int n) { return bbString(1, static_cast<char>(n & 0xFF)); }

// Asc(s) — byte value (0..255) of the first character, or -1 for an empty
// string. bbAsc in bbruntime/bbstring.cpp returns -1 there, so "" stays
// distinguishable from Chr(0), which gives 0 (BUG-112).
inline int bb_Asc(const bbString &s) {
    return s.empty() ? -1 : static_cast<unsigned char>(s[0]);
}

// ---- Numeric encoding ----

// Hex(n) / Bin(n) — always the full 32 bits: 8 uppercase hex digits and
// 32 binary digits with leading zeros, no prefix. bbHex/bbBin in
// bbruntime/bbstring.cpp fill a fixed buffer digit by digit; measured against
// the original: Hex(1) = "00000001", Hex(-255) = "FFFFFF01" (BUG-111).
inline bbString bb_Hex(int n) {
    char buf[16];
    std::snprintf(buf, sizeof(buf), "%08X", static_cast<unsigned int>(n));
    return buf;
}

inline bbString bb_Bin(int n) {
    unsigned int u = static_cast<unsigned int>(n);
    bbString result(32, '0');
    for (int k = 31; k >= 0; --k, u >>= 1)
        if (u & 1) result[k] = '1';
    return result;
}

// String(s, n) — repeat string s n times
inline bbString bb_String(const bbString &s, int n) {
    bbString result;
    result.reserve(s.size() * (size_t)std::max(0, n));
    for (int i = 0; i < n; ++i) result += s;
    return result;
}

#endif // BLITZNEXT_BB_STRING_H
