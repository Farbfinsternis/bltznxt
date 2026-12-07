#include <algorithm>
#include <cmath>
#include <cctype>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <functional>
#include <iostream>
#include <regex>
#include <set>
#include <sstream>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <vector>

#include "commands.h"
#include "emitter.h"
#include "lexer.h"
#include "parser.h"
#include "preprocessor.h"
#include "semant.h"
#include "sourcemap.h"
#include "suggest.h"
#include "token.h"

// Include last: host.h brings in windows.h, whose macros (BOOL, ERROR,
// min/max, ...) must not pollute the project headers above. It also defines
// the ANSI path helpers of ansipath.h (BUG-201).
#include "host.h"
#include "plugin_loader_os.h"   // windows.h: erst nach host.h, siehe dort
#include "plugin_check.h"       // -plugin-check, -plugin-list (PL6)
#include "sha256.h"             // Stempel der fertigen Laufzeit (SPEED.md)

namespace fs = std::filesystem;

// ---- Version ---------------------------------------------------------------
// Single source of truth for -h and -v output (Buglist BUG-02 / REFACTOR R12).

static constexpr const char *kVersion = "0.10.0";

// ---- Config ----------------------------------------------------------------

// Icon und Versionsangaben des fertigen Programms (-icon, -version, -product,
// -company, -copyright). Die IDE setzt sie aus einer Projektdatei (.bltzprj);
// der Compiler selbst kennt keine Projekte (ide/PLAN.md, P9).
struct AppResources {
  std::string icon;        // .ico oder .png (Bytes in der ANSI-Codepage wie alle Pfade)
  std::string version;     // "1", "1.2", "1.2.3" oder "1.2.3.4"
  std::string product;
  std::string company;
  std::string copyright;
  bool any() const {
    return !icon.empty() || !version.empty() || !product.empty() ||
           !company.empty() || !copyright.empty();
  }
};

struct Config {
  AppResources res;
  bool        compileOnly = false;
  // -d: Debug-Bau mit Marken und Rahmen (bb_debug.h, DEBUGGER.md)
  bool        debug       = false;
  // -cppdebug: das erzeugte C++ fuer gdb, -O0 -g, die .cpp bleibt liegen. Fuer
  // die Arbeit an BLTZNXT selbst
  bool        cppDebug    = false;
  // Mit -d gebaut: Graphics/Graphics3D Modus 0 oeffnet ein Fenster statt des
  // Vollbilds, wie der Debug-Build des Originals (BUG-208). Aus der IDE gilt
  // das auch, wenn der Build dort optimiert bleibt.
  bool        debugMode   = false;
  bool        quiet       = false;
  bool        veryQuiet   = false;
  // Alles in einer Uebersetzungseinheit wie vor dem Speed-Update, ohne die
  // fertige Laufzeit (SPEED.md, Notausgang und Vergleich)
  bool        monolithic  = false;
  // Aufruf aus der Original-IDE von Blitz3D: sie setzt die Umgebungsvariable
  // `blitzide` (blitzide/mainframe.cpp). Dann antwortet blitzcc so, wie die
  // IDE es vom Original-Compiler erwartet - siehe transpileIde.
  bool        ide         = false;
  // Meldet den Fortschritt (mit IDE: eine Zeile auf "..." je Phase, an der die
  // IDE ihren Balken fuellt bzw. ihre Ausgabe zeigt). Ohne IDE nicht gesetzt.
  std::function<void(const std::string &)> progress;
  std::string outputName;
  std::string inputPath;
  std::vector<std::string> progArgs;   // mit IDE: alles nach der Quelldatei
};

// ---- Path helper -----------------------------------------------------------
// Search order:
//   1. CWD-relative
//   2. exe-dir-relative          (blitzcc.exe is in bin/, so bin/rel)
//   3. exe-dir/../relative       (one level up from bin/ = project root)
//   4. "../" CWD-relative        (legacy fallback)
//   5. $BLITZPATH-relative
static fs::path g_exeDir_;

static fs::path resolvePath(const std::string &rel) {
  fs::path p = fs::absolute(rel);
  if (fs::exists(p)) return p;
  if (!g_exeDir_.empty()) {
    fs::path p2 = g_exeDir_ / rel;
    if (fs::exists(p2)) return p2;
    fs::path p3 = g_exeDir_ / ".." / rel;
    if (fs::exists(p3)) return p3;
  }
  fs::path p4 = fs::absolute("../" + rel);
  if (fs::exists(p4)) return p4;
  const char *bp = std::getenv("BLITZPATH");
  if (bp) {
    fs::path p5 = ansiPath(bp) / rel;
    if (fs::exists(p5)) return p5;
  }
  return p; // not found — caller checks existence
}

// ---- Plugins (PLUGINS.md, PL2) ---------------------------------------------
//
// Der plugins/-Ordner von BLTZNXT: neben blitzcc oder eine Ebene darueber
// (bin/blitzcc.exe -> plugins/), sonst unter BLITZPATH. Anders als
// resolvePath nie relativ zum Arbeitsverzeichnis - welche Plugins ein
// Programm bekommt, soll nicht davon abhaengen, wo blitzcc gestartet wurde.
static fs::path globalPluginDir() {
  std::error_code ec;
  if (!g_exeDir_.empty()) {
    if (fs::is_directory(g_exeDir_ / "plugins", ec)) return g_exeDir_ / "plugins";
    if (fs::is_directory(g_exeDir_ / ".." / "plugins", ec))
      return fs::weakly_canonical(g_exeDir_ / ".." / "plugins", ec);
  }
  if (const char *bp = std::getenv("BLITZPATH"))
    if (fs::is_directory(ansiPath(bp) / "plugins", ec)) return ansiPath(bp) / "plugins";
  return {};
}

// Sucht die Plugins fuer eine Quelldatei (leer: nur die von BLTZNXT, fuer -k).
// Warnungen ueber uebergangene Plugins gehen auf stderr.
static void scanPlugins(const std::string &inputPath, bool warn = true) {
  auto &reg = pluginRegistry();
  reg.clear();
  std::vector<PluginRoot> roots;
  const fs::path global = globalPluginDir();
  if (!inputPath.empty()) {
    // Neben der Quelldatei: ein Plugin des Projekts, braucht eine Freigabe
    // (PL9) - ausser die Quelldatei liegt im Ordner von BLTZNXT selbst
    const fs::path local = fs::absolute(ansiPath(inputPath)).parent_path() / "plugins";
    std::error_code e1, e2;
    const bool same = !global.empty() && fs::exists(local, e1) &&
                      fs::equivalent(local, global, e2);
    roots.push_back({local, !same});
  }
  roots.push_back({global, false});
  reg.scan(roots);
  if (warn)
    for (const auto &w : reg.warnings()) std::cerr << "warning: " << w << "\n";
}

// -k  → one name per line
// +k  → keywords and signatures as the original prints them (listCommandsBlitz)
static void listCommands() {
  for (const auto &c : kCommands) std::cout << c.name << "\n";
  scanPlugins("", /*warn=*/false);
  for (const auto *pc : pluginRegistry().commands())
    if (pc->conflict.empty()) std::cout << pc->cmd.name << "\n";
}

// ---- Die Original-IDE von Blitz3D ------------------------------------------
//
// Die IDE ruft blitzcc so auf (blitzide/libs.cpp, mainframe.cpp) und liest
// stdout und stderr aus derselben Leitung:
//
//   blitzcc -q                   beim Start: jede Ausgabe ist ein Fehler
//                                ("Compiler environment error"), die IDE
//                                beendet sich
//   blitzcc +k                   Schluesselwoerter fuer Faerbung und
//                                Kurzhilfe, getrennt am ersten Leerzeichen
//   blitzcc -q [-d] [-c] [-o "x.exe"] "datei.bb" [Programmargumente]
//                                Zeilen auf "..." sind Fortschritt; die
//                                erste andere Zeile ist ein Fehler, im
//                                Format "datei":z:s:z:s:meldung springt die
//                                IDE dorthin; ohne -o und -c laeuft das
//                                Programm nach "Executing..."
//
// Nachgebaut nach blitz/main.cpp des Originals.

// +k im Format des Originals, immer - die IDE ruft es beim Start auf, bevor
// sie `blitzide` setzt: die Schluesselwoerter der Sprache nackt,
// Funktionen mit Rueckgabe `Name# ( a,b[,c] )`, Befehle `Name a,b[,c]`,
// Ganzzahlen ohne `%`. Die Liste der Schluesselwoerter ist die, die das
// Original-blitzcc +k ausgibt.
static const char *const kBlitzKeywords[] = {
  "Abs", "After", "And", "Before", "Case", "Const", "Data", "Default",
  "Delete", "Dim", "Each", "Else", "ElseIf", "EndIf", "Exit", "False",
  "Field", "First", "Float", "For", "Forever", "Function", "Global", "Gosub",
  "Goto", "Handle", "If", "Include", "Insert", "Int", "Last", "Local", "Mod",
  "New", "Next", "Not", "Null", "Object", "Or", "Pi", "Read", "Repeat",
  "Restore", "Return", "Sar", "Select", "Sgn", "Shl", "Shr", "Step", "Str",
  "Then", "To", "True", "Type", "Until", "Wend", "While", "Xor",
};

static std::string blitzParams(const std::string &params) {
  std::string out;
  size_t pos = 0;
  bool first = true;
  while (pos < params.size()) {
    size_t comma = params.find(',', pos);
    std::string tok = params.substr(pos, comma == std::string::npos
                                             ? std::string::npos
                                             : comma - pos);
    pos = (comma == std::string::npos) ? params.size() : comma + 1;
    const bool optional = !tok.empty() && tok.back() == '?';
    if (optional) tok.pop_back();
    if (!tok.empty() && tok.back() == '%') tok.pop_back();
    const std::string sep = first ? "" : ",";
    out += optional ? "[" + sep + tok + "]" : sep + tok;
    first = false;
  }
  return out;
}

static void listCommandsBlitz() {
  std::unordered_set<std::string> kw;
  for (const char *k : kBlitzKeywords) {
    std::cout << k << "\n";
    kw.insert(toUpper(k));
  }
  auto print = [](const std::string &name, const std::string &ret, const std::string &params) {
    const std::string p = blitzParams(params);
    if (ret.empty()) {
      std::cout << name << " " << p << "\n";
    } else {
      const std::string suffix = (ret == "#" || ret == "$") ? ret : "";
      std::cout << name << suffix << " ( " << (p.empty() ? "" : p + " ") << ")\n";
    }
  };
  for (const auto &c : kCommands) {
    if (kw.count(toUpper(c.name))) continue;
    print(c.name, c.ret, c.params);
  }
  // Plugins von BLTZNXT (PLUGINS.md); die IDE liest stdout und stderr aus
  // einer Leitung, deshalb hier ohne Warnungen
  scanPlugins("", /*warn=*/false);
  for (const auto *pc : pluginRegistry().commands()) {
    if (!pc->conflict.empty() || kw.count(toUpper(pc->cmd.name))) continue;
    print(pc->cmd.name, pc->cmd.ret, pc->table);
  }
}

// Was dem Compiler fehlt, um zu uebersetzen; leer, wenn alles da ist. Das
// Original prueft beim nackten Aufruf ebenso seine Umgebung.
#ifndef _WIN32
// Unter Linux: SDL3 aus build_linux.sh (libs/linux/...) oder vom System
static bool systemHeader(const char *rel) {
  return fs::exists(fs::path("/usr/include") / rel) ||
         fs::exists(fs::path("/usr/local/include") / rel);
}
#endif

static std::string toolchainProblem() {
#ifdef _WIN32
  if (!fs::exists(resolvePath("tools/mingw64/bin/g++.exe")))
    return "BLTZNXT: g++ not found (tools/mingw64)";
#else
  if (host::findInPath("g++").empty())
    return "BLTZNXT: g++ not found in PATH";
#endif
  if (!fs::exists(resolvePath("src/compiler/bb_runtime.h")))
    return "BLTZNXT: runtime headers not found (src/compiler)";
#ifdef _WIN32
  if (!fs::exists(resolvePath("libs/sd3/x86_64-w64-mingw32/lib/libSDL3.dll.a")))
    return "BLTZNXT: SDL3 not found (libs/sd3)";
#else
  if (!fs::exists(resolvePath("libs/linux/sdl3/include/SDL3/SDL.h")) &&
      !systemHeader("SDL3/SDL.h"))
    return "BLTZNXT: SDL3 not found (libs/linux/sdl3 or system) - run build_linux.sh";
#endif
  return "";
}

// Die erste Fehlermeldung im Format der IDE. Unsere Meldungen lauten
// `datei:zeile:spalte: error: text`; das Original schreibt
// `"datei":zeile:spalte:zeile:spalte:text` (blitz/main.cpp). Eine Meldung
// ohne Stelle geht als einfache Zeile hinaus - die IDE zeigt sie dann nur an.
static std::string ideError(const std::string &log) {
  static const std::regex re(R"(^(.*):(\d+):(\d+): (?:fatal )?error: (.*)$)");
  std::istringstream in(log);
  std::string line, plain;
  while (std::getline(in, line)) {
    if (!line.empty() && line.back() == '\r') line.pop_back();
    if (line.empty()) continue;
    std::smatch m;
    const bool diag = std::regex_match(line, m, re);
    if (diag && m[2] != "0") {
      const std::string rc = m[2].str() + ":" + m[3].str();
      return "\"" + m[1].str() + "\":" + rc + ":" + rc + ":" + m[4].str();
    }
    if (plain.empty()) plain = diag ? m[4].str() : line;
  }
  return plain.empty() ? "Compilation failed" : plain;
}

// g++ ohne eigenes Konsolenfenster starten: die IDE startet blitzcc ohne
// Konsole (DETACHED_PROCESS), und jedes Konsolenprogramm darunter bekaeme
// sonst ein eigenes Fenster. Nur unter Windows von Bedeutung.
static bool g_noConsole_ = false;

// ---- Semantic check: unknown calls (WEAK-03, Stufe 1 und 2) ----------------
//
// Walks the entire AST and reports any CallExpr whose name is not in
// kCommands[] and is not a user-defined Function. A name that is close to
// a known one is named in the message ("did you mean ...?"), which is the
// most common case by far: a typo in a command name. Type and arity
// checking is not here but in the Analyzer (semant.h).

static void collectCallsExpr(const ExprNode *e,
                              std::vector<const CallExpr *> &out);
static void collectCallsBlock(const std::vector<std::unique_ptr<ASTNode>> &blk,
                              std::vector<const CallExpr *> &out);

static void collectCallsExpr(const ExprNode *e,
                              std::vector<const CallExpr *> &out) {
  if (!e) return;
  if (auto *ce = dynamic_cast<const CallExpr *>(e)) {
    out.push_back(ce);
    for (auto &a : ce->args) collectCallsExpr(a.get(), out);
  } else if (auto *be = dynamic_cast<const BinaryExpr *>(e)) {
    collectCallsExpr(be->left.get(), out);
    collectCallsExpr(be->right.get(), out);
  } else if (auto *ue = dynamic_cast<const UnaryExpr *>(e)) {
    collectCallsExpr(ue->expr.get(), out);
  } else if (auto *fa = dynamic_cast<const FieldAccess *>(e)) {
    collectCallsExpr(fa->object.get(), out);
  } else if (auto *va = dynamic_cast<const VectorAccess *>(e)) {
    collectCallsExpr(va->base.get(), out);
    collectCallsExpr(va->index.get(), out);
  } else if (auto *aa = dynamic_cast<const ArrayAccess *>(e)) {
    for (auto &idx : aa->indices) collectCallsExpr(idx.get(), out);
  } else if (auto *bef = dynamic_cast<const BeforeExpr *>(e)) {
    collectCallsExpr(bef->object.get(), out);
  } else if (auto *aft = dynamic_cast<const AfterExpr *>(e)) {
    collectCallsExpr(aft->object.get(), out);
  }
  // LiteralExpr, VarExpr, NewExpr, FirstExpr, LastExpr — no sub-exprs
}

static void collectCallsNode(const ASTNode *node,
                              std::vector<const CallExpr *> &out) {
  if (!node) return;
  if (auto *ce = dynamic_cast<const CallExpr *>(node)) {
    out.push_back(ce);
    for (auto &a : ce->args) collectCallsExpr(a.get(), out);
  } else if (auto *vd = dynamic_cast<const VarDecl *>(node)) {
    collectCallsExpr(vd->initValue.get(), out);
  } else if (auto *as = dynamic_cast<const AssignStmt *>(node)) {
    collectCallsExpr(as->value.get(), out);
  } else if (auto *aas = dynamic_cast<const ArrayAssignStmt *>(node)) {
    for (auto &idx : aas->indices) collectCallsExpr(idx.get(), out);
    collectCallsExpr(aas->value.get(), out);
  } else if (auto *fas = dynamic_cast<const FieldAssignStmt *>(node)) {
    collectCallsExpr(fas->object.get(), out);
    collectCallsExpr(fas->value.get(), out);
  } else if (auto *vas = dynamic_cast<const VectorAssignStmt *>(node)) {
    collectCallsExpr(vas->base.get(), out);
    collectCallsExpr(vas->index.get(), out);
    collectCallsExpr(vas->value.get(), out);
  } else if (auto *is = dynamic_cast<const IfStmt *>(node)) {
    collectCallsExpr(is->condition.get(), out);
    collectCallsBlock(is->thenBlock, out);
    collectCallsBlock(is->elseBlock, out);
  } else if (auto *ws = dynamic_cast<const WhileStmt *>(node)) {
    collectCallsExpr(ws->condition.get(), out);
    collectCallsBlock(ws->block, out);
  } else if (auto *rs = dynamic_cast<const RepeatStmt *>(node)) {
    collectCallsExpr(rs->condition.get(), out);
    collectCallsBlock(rs->block, out);
  } else if (auto *fs = dynamic_cast<const ForStmt *>(node)) {
    collectCallsExpr(fs->start.get(), out);
    collectCallsExpr(fs->end.get(), out);
    collectCallsExpr(fs->step.get(), out);
    collectCallsBlock(fs->block, out);
  } else if (auto *ss = dynamic_cast<const SelectStmt *>(node)) {
    collectCallsExpr(ss->expr.get(), out);
    for (auto &c : ss->cases) {
      for (auto &ex : c.expressions) collectCallsExpr(ex.get(), out);
      collectCallsBlock(c.block, out);
    }
    collectCallsBlock(ss->defaultBlock, out);
  } else if (auto *fes = dynamic_cast<const ForEachStmt *>(node)) {
    collectCallsBlock(fes->block, out);
  } else if (auto *fd = dynamic_cast<const FunctionDecl *>(node)) {
    collectCallsBlock(fd->body, out);
  } else if (auto *ret = dynamic_cast<const ReturnStmt *>(node)) {
    collectCallsExpr(ret->value.get(), out);
  } else if (auto *cd = dynamic_cast<const ConstDecl *>(node)) {
    collectCallsExpr(cd->value.get(), out);
  } else if (auto *ds = dynamic_cast<const DimStmt *>(node)) {
    for (auto &d : ds->dims) collectCallsExpr(d.get(), out);
  } else if (auto *del = dynamic_cast<const DeleteStmt *>(node)) {
    collectCallsExpr(del->object.get(), out);
  } else if (auto *ins = dynamic_cast<const InsertStmt *>(node)) {
    collectCallsExpr(ins->object.get(), out);
    collectCallsExpr(ins->target.get(), out);
  } else if (auto *pr = dynamic_cast<const Program *>(node)) {
    // "Local x = f()" is wrapped in a Program node so that "Local x, y" fits
    // one statement — without this branch every call in a Local/Global
    // initialiser escaped the check and only g++ complained.
    collectCallsBlock(pr->nodes, out);
  }
  // ExitStmt, EndStmt, LabelStmt, GotoStmt, GosubStmt,
  // DataStmt, ReadStmt, RestoreStmt, TypeDecl — nothing to walk
}

static void collectCallsBlock(const std::vector<std::unique_ptr<ASTNode>> &blk,
                              std::vector<const CallExpr *> &out) {
  for (auto &s : blk) collectCallsNode(s.get(), out);
}

// ---- Userlibs: deklariert, aber nicht unterstuetzt -------------------------
//
// Blitz3D erweitert seinen Befehlssatz ueber 32-Bit-Windows-DLLs, die in
// userlibs/*.decls deklariert werden. BlitzNext unterstuetzt das nicht und
// wird es nicht: Begruendung und der Plan fuer einen Ersatz stehen in
// VISION.md, der Eintrag fuer Nutzer in KNOWN_ISSUES.md. Ohne diese Pruefung
// scheitert so ein Programm an einem gewoehnlichen "unknown function or
// command" - richtig, aber nichtssagend. Deshalb werden die Deklarationen
// gelesen (nur ihre Namen) und ein passender Aufruf bekommt gesagt, was
// wirklich los ist.
//
// Format laut userlibs/UserLibs.txt: eine Zeile '.lib "name.dll"' eroeffnet
// die Datei, jede weitere deklariert eine Funktion wie in Blitz, optional
// gefolgt von :"dekorierter Name". Hier zaehlt nur der Name vor der Klammer,
// ohne sein Typkuerzel.

static const std::unordered_map<std::string, std::string> &userlibDeclNames() {
  static const std::unordered_map<std::string, std::string> names = [] {
    std::unordered_map<std::string, std::string> m;
    std::error_code ec;
    fs::path dir = resolvePath("userlibs");
    if (!fs::is_directory(dir, ec)) return m;
    for (const auto &entry : fs::directory_iterator(dir, ec)) {
      if (ec) break;
      if (!entry.is_regular_file(ec)) continue;
      std::string ext = ansiString(entry.path().extension());
      std::transform(ext.begin(), ext.end(), ext.begin(),
                     [](unsigned char c) { return (char)std::tolower(c); });
      if (ext != ".decls") continue;
      std::ifstream in(entry.path());
      std::string   line;
      while (std::getline(in, line)) {
        size_t i = line.find_first_not_of(" \t\r");
        if (i == std::string::npos) continue;
        if (line[i] == ';' || line[i] == '.') continue;   // Kommentar, .lib
        size_t j = i;
        while (j < line.size() &&
               (std::isalnum((unsigned char)line[j]) || line[j] == '_')) ++j;
        if (j == i) continue;
        std::string name = line.substr(i, j - i);
        // Ein Typkuerzel (% # $) steht zwischen Name und Klammer.
        while (j < line.size() && (line[j] == '%' || line[j] == '#' ||
                                   line[j] == '$')) ++j;
        while (j < line.size() && (line[j] == ' ' || line[j] == '\t')) ++j;
        if (j >= line.size() || line[j] != '(') continue;
        m.emplace(toUpper(name), ansiString(entry.path().filename()));
      }
    }
    return m;
  }();
  return names;
}

// Returns number of errors emitted (0 = clean).
static int checkCalls(const Program *prog, const SourceMap &map) {
  // Build known-name set: all built-in commands + user-defined functions.
  // The spelled-out names are kept alongside, in this fixed order, so a
  // suggestion can be printed the way the table or the source writes it.
  std::unordered_set<std::string> known;
  std::vector<std::string>        knownNames;
  for (const auto &c : kCommands) {
    known.insert(toUpper(c.name));
    knownNames.push_back(c.name);
  }
  // Plugin-Befehle (PLUGINS.md); Zusammenstoesse meldet semant.h beim Aufruf
  for (const auto *pc : pluginRegistry().commands()) {
    known.insert(toUpper(pc->cmd.name));
    knownNames.push_back(pc->cmd.name);
  }
  int errors = 0;
  for (const auto &s : prog->nodes)
    if (auto *fd = dynamic_cast<const FunctionDecl *>(s.get())) {
      known.insert(toUpper(fd->name));
      knownNames.push_back(fd->name);
      // Eine eigene Funktion darf keinen Plugin-Befehl verdecken: sonst
      // ruft das Programm still die eine statt des anderen
      if (const auto *pc = pluginRegistry().find(fd->name)) {
        std::cerr << map.format(fd->line, std::max(1, fd->col))
                  << ": error: Function '" << fd->name << "' has the same name as a command of plugin \""
                  << pc->plugin << "\" - rename the function or remove the plugin\n";
        ++errors;
      }
    }

  std::vector<const CallExpr *> calls;
  collectCallsBlock(prog->nodes, calls);

  for (const auto *ce : calls) {
    if (known.count(toUpper(ce->name)) == 0) {
      const auto &ul = userlibDeclNames();
      auto       it = ul.find(toUpper(ce->name));
      if (it != ul.end()) {
        std::cerr << map.format(ce->line, std::max(1, ce->col))
                  << ": error: '" << ce->name << "' is declared in userlibs/"
                  << it->second
                  << " - userlibs are not supported, see KNOWN_ISSUES.md\n";
        ++errors;
        continue;
      }
      std::string hint = didYouMean(ce->name, knownNames);
      std::cerr << map.format(ce->line, std::max(1, ce->col))
                << ": error: unknown function or command '" << ce->name
                << "'" << hint << "\n";
      ++errors;
    }
  }
  return errors;
}

// ---- Plugin-Konstanten (PLUGINS.md, PL6) ------------------------------------
//
// Ein Programm benutzt die Konstanten eines Plugins wie eingebaute, ohne
// Const. Gesetzt wird nur, was das Programm benutzt und nicht selbst
// deklariert (Const, Global, Local, Dim, Parameter): eine neue Konstante in
// einer spaeteren Plugin-Version darf kein bestehendes Programm brechen, das
// den Namen schon fuer sich verwendet. Die Konstante kommt als ConstDecl vorn
// ins Programm; Pruefung und Emitter behandeln sie wie eine eigene. Das Plugin
// selbst braucht das Programm dafuer nicht (es wird nicht als benutzt
// markiert): der Wert steht fest im Programm.

static void collectDeclsBlock(const std::vector<std::unique_ptr<ASTNode>> &blk,
                              std::unordered_set<std::string> &out);

static void collectDeclsNode(const ASTNode *node, std::unordered_set<std::string> &out) {
  if (!node) return;
  if (auto *vd = dynamic_cast<const VarDecl *>(node)) {
    out.insert(toLower(vd->name));
  } else if (auto *cd = dynamic_cast<const ConstDecl *>(node)) {
    out.insert(toLower(cd->name));
  } else if (auto *ds = dynamic_cast<const DimStmt *>(node)) {
    out.insert(toLower(ds->name));
  } else if (auto *fd = dynamic_cast<const FunctionDecl *>(node)) {
    for (const auto &p : fd->params) out.insert(toLower(p.name));
    collectDeclsBlock(fd->body, out);
  } else if (auto *is = dynamic_cast<const IfStmt *>(node)) {
    collectDeclsBlock(is->thenBlock, out);
    collectDeclsBlock(is->elseBlock, out);
  } else if (auto *ws = dynamic_cast<const WhileStmt *>(node)) {
    collectDeclsBlock(ws->block, out);
  } else if (auto *rs = dynamic_cast<const RepeatStmt *>(node)) {
    collectDeclsBlock(rs->block, out);
  } else if (auto *fs = dynamic_cast<const ForStmt *>(node)) {
    collectDeclsBlock(fs->block, out);
  } else if (auto *ss = dynamic_cast<const SelectStmt *>(node)) {
    for (auto &c : ss->cases) collectDeclsBlock(c.block, out);
    collectDeclsBlock(ss->defaultBlock, out);
  } else if (auto *fes = dynamic_cast<const ForEachStmt *>(node)) {
    collectDeclsBlock(fes->block, out);
  } else if (auto *pr = dynamic_cast<const Program *>(node)) {
    collectDeclsBlock(pr->nodes, out);   // "Local a, b" steht in einem Program-Knoten
  }
}

static void collectDeclsBlock(const std::vector<std::unique_ptr<ASTNode>> &blk,
                              std::unordered_set<std::string> &out) {
  for (auto &s : blk) collectDeclsNode(s.get(), out);
}

// Gibt die Zahl der Fehler zurueck (Zusammenstoss bei einem benutzten Namen).
static int addPluginConstants(Program *prog, const std::vector<Token> &tokens,
                              const SourceMap &map) {
  const auto &reg = pluginRegistry();
  if (reg.constants().empty()) return 0;
  std::unordered_set<std::string> declared;
  collectDeclsBlock(prog->nodes, declared);
  std::unordered_set<std::string> done;
  std::vector<std::unique_ptr<ASTNode>> added;
  int errors = 0;
  for (const auto &t : tokens) {
    if (t.type != TokenType::ID) continue;
    const auto *kc = reg.findConstant(t.value);
    if (!kc) continue;
    const std::string lo = toLower(t.value);
    if (declared.count(lo) || !done.insert(lo).second) continue;
    if (!kc->conflict.empty()) {
      std::cerr << map.format(t.line, std::max(1, t.col)) << ": error: " << kc->conflict
                << " - remove one of the plugins or declare the name yourself\n";
      ++errors;
      continue;
    }
    const auto &k = kc->konst;
    std::unique_ptr<ExprNode> value;
    bool negative = false;
    Token lit{TokenType::INT_LIT, "", t.line, t.col};
    if (k.type == '$') {
      lit.type  = TokenType::STRING_LIT;
      lit.value = bltzplug::utf8To1252(k.sval);
    } else if (k.type == '#') {
      char buf[48];
      std::snprintf(buf, sizeof(buf), "%.9g", (double)std::fabs(k.fval));
      lit.type  = TokenType::FLOAT_LIT;
      lit.value = buf;
      negative  = std::signbit(k.fval);
    } else {
      // Der Betrag als Text; INT_MIN wird dabei 2147483648 und laeuft beim
      // Lesen um, die Verneinung ergibt wieder INT_MIN
      negative  = k.ival < 0;
      lit.value = std::to_string(negative ? -(int64_t)k.ival : (int64_t)k.ival);
    }
    value = std::make_unique<LiteralExpr>(lit);
    value->line = t.line;
    value->col  = t.col;
    if (negative) {
      value = std::make_unique<UnaryExpr>("-", std::move(value));
      value->line = t.line;
      value->col  = t.col;
    }
    auto cd  = std::make_unique<ConstDecl>(k.name, std::string(1, k.type), std::move(value));
    cd->line = t.line;
    cd->col  = t.col;
    added.push_back(std::move(cd));
  }
  prog->nodes.insert(prog->nodes.begin(), std::make_move_iterator(added.begin()),
                     std::make_move_iterator(added.end()));
  return errors;
}

// ---- Semantic check: Gosub inside a function -------------------------------
//
// Gosub is a main-program construct: a bare "Return" inside a function returns
// from the function (Milestone 11), so a subroutine inside a function has no
// way to spell its own return. The emitter would produce C++ that does not
// compile — __gosub_ret__ and the dispatch switch exist only in main() — so
// this is reported here as one clear error instead of three g++ messages
// against generated code the user never wrote.

static void collectGosubsBlock(const std::vector<std::unique_ptr<ASTNode>> &blk,
                               std::vector<const GosubStmt *> &out);

// Does not descend into nested FunctionDecls — each is checked on its own.
static void collectGosubsNode(const ASTNode *node,
                              std::vector<const GosubStmt *> &out) {
  if (!node) return;
  if (auto *gs = dynamic_cast<const GosubStmt *>(node)) {
    out.push_back(gs);
  } else if (auto *is = dynamic_cast<const IfStmt *>(node)) {
    collectGosubsBlock(is->thenBlock, out);
    collectGosubsBlock(is->elseBlock, out);
  } else if (auto *ws = dynamic_cast<const WhileStmt *>(node)) {
    collectGosubsBlock(ws->block, out);
  } else if (auto *rs = dynamic_cast<const RepeatStmt *>(node)) {
    collectGosubsBlock(rs->block, out);
  } else if (auto *fs = dynamic_cast<const ForStmt *>(node)) {
    collectGosubsBlock(fs->block, out);
  } else if (auto *ss = dynamic_cast<const SelectStmt *>(node)) {
    for (auto &c : ss->cases) collectGosubsBlock(c.block, out);
    collectGosubsBlock(ss->defaultBlock, out);
  } else if (auto *fes = dynamic_cast<const ForEachStmt *>(node)) {
    collectGosubsBlock(fes->block, out);
  } else if (auto *pr = dynamic_cast<const Program *>(node)) {
    collectGosubsBlock(pr->nodes, out);
  }
}

static void collectGosubsBlock(const std::vector<std::unique_ptr<ASTNode>> &blk,
                               std::vector<const GosubStmt *> &out) {
  for (auto &s : blk) collectGosubsNode(s.get(), out);
}

// Returns number of errors emitted (0 = clean).
static int checkGosubScope(const std::vector<std::unique_ptr<ASTNode>> &nodes,
                           const SourceMap &map) {
  int errors = 0;
  for (const auto &n : nodes) {
    if (auto *pr = dynamic_cast<const Program *>(n.get())) {
      errors += checkGosubScope(pr->nodes, map); // included file
      continue;
    }
    auto *fd = dynamic_cast<const FunctionDecl *>(n.get());
    if (!fd) continue;
    std::vector<const GosubStmt *> gosubs;
    collectGosubsBlock(fd->body, gosubs);
    for (const auto *gs : gosubs) {
      std::cerr << map.format(gs->line, std::max(1, gs->col))
                << ": error: Gosub is not "
                << "allowed inside a function ('" << fd->name << "') - a bare "
                << "Return there returns from the function. Move the subroutine "
                << "into the main program or make it a function.\n";
      ++errors;
    }
  }
  return errors;
}

// ---- Transpiler ------------------------------------------------------------

// ---- Icon und Versionsangaben -----------------------------------------------
//
// Fenster-Icon (alle Systeme): ein PNG wird als Byte-Feld in eine eigene
// Uebersetzungseinheit geschrieben und mit -DBB_APP_ICON gebaut; die
// Laufzeit setzt es nach dem Oeffnen des Fensters (bb_image.h). Ausserhalb
// von Windows gilt das auch fuer eine ICO: ihr groesster Eintrag (PNG oder
// BMP) wird eingebettet, denn dort traegt die Programmdatei kein Icon. Unter Windows
// kommt eine Ressource dazu: das Icon der EXE (Explorer, Taskleiste) und
// VERSIONINFO, uebersetzt mit windres aus der MinGW-Werkzeugkette. Ein PNG
// wird dafuer unveraendert in eine ICO-Huelle gesteckt (Windows liest
// PNG-Eintraege seit Vista).

// Alles Temporaere liegt in einem eigenen Ordner, der am Ende verschwindet.
struct ResourceDir {
  fs::path dir;
  ~ResourceDir() {
    if (!dir.empty()) { std::error_code ec; fs::remove_all(dir, ec); }
  }
};

static bool readAllBytes(const fs::path &p, std::string &out) {
  std::ifstream in(p, std::ios::binary);
  if (!in) return false;
  out.assign((std::istreambuf_iterator<char>(in)), std::istreambuf_iterator<char>());
  return true;
}

static bool writeAllBytes(const fs::path &p, const std::string &data) {
  std::ofstream out(p, std::ios::binary);
  out.write(data.data(), (std::streamsize)data.size());
  return bool(out);
}

static bool isPng(const std::string &d) {
  return d.size() > 24 && d.compare(0, 8, "\x89PNG\r\n\x1a\n", 8) == 0;
}

static bool isIco(const std::string &d) {
  return d.size() > 6 && d[0] == 0 && d[1] == 0 && d[2] == 1 && d[3] == 0;
}

#ifdef _WIN32
// Ein PNG als einziger Eintrag einer ICO-Datei.
static std::string pngAsIco(const std::string &png) {
  auto be32 = [&png](size_t at) {
    return (uint32_t(uint8_t(png[at])) << 24) | (uint32_t(uint8_t(png[at + 1])) << 16) |
           (uint32_t(uint8_t(png[at + 2])) << 8) | uint32_t(uint8_t(png[at + 3]));
  };
  const uint32_t w = be32(16), h = be32(20);   // IHDR
  std::string ico;
  auto u16 = [&ico](uint16_t v) { ico += char(v & 0xff); ico += char(v >> 8); };
  auto u32 = [&ico](uint32_t v) { for (int i = 0; i < 4; ++i) ico += char((v >> (8 * i)) & 0xff); };
  u16(0); u16(1); u16(1);                         // ICONDIR: reserviert, Typ Icon, ein Bild
  ico += char(w >= 256 ? 0 : w);                  // 0 steht fuer 256 und mehr
  ico += char(h >= 256 ? 0 : h);
  ico += char(0); ico += char(0);                 // keine Palette, reserviert
  u16(1); u16(32);                                // Ebenen, Bits je Bildpunkt
  u32(uint32_t(png.size())); u32(6 + 16);         // Groesse, Abstand der Daten
  return ico + png;
}

// Text fuer eine RC-Zeichenkette: " verdoppeln, \ verdoppeln, keine Zeilenumbrueche.
static std::string rcString(const std::string &s) {
  std::string out;
  for (char c : s) {
    if (c == '"') out += "\"\"";
    else if (c == '\\') out += "\\\\";
    else if (c == '\r' || c == '\n') out += ' ';
    else out += c;
  }
  return out;
}
#else
// Der groesste Eintrag einer ICO-Datei als Datei, die stb_image lesen kann:
// ein PNG-Eintrag unveraendert, ein BMP-Eintrag (DIB ohne Dateikopf, Hoehe
// doppelt wegen der Maske) mit Dateikopf und halber Hoehe. Die UND-Maske
// bleibt dabei weg; 32-Bit-Eintraege bringen ihr Alpha selbst mit.
// Leer, wenn die Datei kaputt ist.
static std::string icoLargestImage(const std::string &ico) {
  auto u16 = [&ico](size_t at) {
    return uint32_t(uint8_t(ico[at])) | (uint32_t(uint8_t(ico[at + 1])) << 8);
  };
  auto u32 = [&ico, &u16](size_t at) { return u16(at) | (u16(at + 2) << 16); };
  const size_t count = ico.size() >= 6 ? u16(4) : 0;
  if (count == 0 || ico.size() < 6 + 16 * count) return {};
  size_t best = 0;
  uint32_t bestArea = 0, bestBits = 0;
  for (size_t i = 0; i < count; ++i) {
    const size_t e = 6 + 16 * i;
    const uint32_t w = uint8_t(ico[e]) ? uint8_t(ico[e]) : 256;   // 0 steht fuer 256
    const uint32_t h = uint8_t(ico[e + 1]) ? uint8_t(ico[e + 1]) : 256;
    const uint32_t bits = u16(e + 6);
    if (w * h > bestArea || (w * h == bestArea && bits > bestBits)) {
      best = e; bestArea = w * h; bestBits = bits;
    }
  }
  const size_t size = u32(best + 8), at = u32(best + 12);
  if (at > ico.size() || size > ico.size() - at || size < 40) return {};
  std::string img = ico.substr(at, size);
  if (isPng(img)) return img;

  // BMP: BITMAPINFOHEADER beginnt mit seiner Groesse (40 und mehr)
  const uint32_t hdr = uint32_t(uint8_t(img[0])) | (uint32_t(uint8_t(img[1])) << 8);
  if (hdr < 40 || hdr > img.size()) return {};
  auto get32 = [&img](size_t p) {
    return uint32_t(uint8_t(img[p])) | (uint32_t(uint8_t(img[p + 1])) << 8) |
           (uint32_t(uint8_t(img[p + 2])) << 16) | (uint32_t(uint8_t(img[p + 3])) << 24);
  };
  auto put32 = [&img](size_t p, uint32_t v) {
    for (int i = 0; i < 4; ++i) img[p + i] = char((v >> (8 * i)) & 0xff);
  };
  put32(8, uint32_t(int32_t(get32(8)) / 2));      // Hoehe ohne Maske
  const uint32_t bits = uint8_t(img[14]) | (uint32_t(uint8_t(img[15])) << 8);
  uint32_t colors = get32(32);
  if (bits <= 8 && colors == 0) colors = 1u << bits;
  if (bits > 8) colors = 0;
  const uint32_t pixels = 14 + hdr + colors * 4;  // Abstand der Bilddaten in der Datei
  std::string file = "BM";
  auto add32 = [&file](uint32_t v) { for (int i = 0; i < 4; ++i) file += char((v >> (8 * i)) & 0xff); };
  add32(uint32_t(14 + img.size()));
  add32(0);
  add32(pixels);
  return file + img;
}
#endif

// "1.2.3" -> {1,2,3,0}; false bei anderer Form.
static bool parseVersion(const std::string &v, int out[4]) {
  out[0] = out[1] = out[2] = out[3] = 0;
  if (v.empty()) return true;
  static const std::regex re(R"(^(\d{1,5})(?:\.(\d{1,5}))?(?:\.(\d{1,5}))?(?:\.(\d{1,5}))?$)");
  std::smatch m;
  if (!std::regex_match(v, m, re)) return false;
  for (int i = 0; i < 4; ++i) out[i] = m[i + 1].matched ? std::stoi(m[i + 1].str()) : 0;
  for (int i = 0; i < 4; ++i) if (out[i] > 65535) return false;
  return true;
}

// Bereitet Icon und Versionsangaben vor und haengt die Teile an die
// Befehlszeile von g++ an. false: Fehler, die Meldung steht auf stderr.
static bool prepareResources(const AppResources &res, const std::string &outputPath,
                             host::Args &args, ResourceDir &tmp) {
  if (!res.any()) return true;
  using host::arg;

  std::string icon;
  bool png = false;
  if (!res.icon.empty()) {
    if (!readAllBytes(ansiPath(res.icon), icon)) {
      std::cerr << res.icon << ":0:0: error: icon file not found\n";
      return false;
    }
    png = isPng(icon);
    if (!png && !isIco(icon)) {
      std::cerr << res.icon << ":0:0: error: the icon must be a .ico or .png file\n";
      return false;
    }
  }
  int ver[4];
  if (!parseVersion(res.version, ver)) {
    std::cerr << "error: -version must look like 1, 1.2, 1.2.3 or 1.2.3.4 (got \""
              << res.version << "\")\n";
    return false;
  }

  std::error_code ec;
  tmp.dir = fs::temp_directory_path(ec) / ("bltznxt-res-" + std::to_string(host::processId()));
  fs::create_directories(tmp.dir, ec);
  if (ec) {
    std::cerr << "error: cannot create a folder for the program resources\n";
    return false;
  }

  // Fenster-Icon aus dem PNG; ausserhalb von Windows auch aus einer ICO
  // (unter Windows nimmt SDL das Icon der EXE fuers Fenster)
  std::string windowIcon = png ? icon : std::string();
#ifndef _WIN32
  if (!icon.empty() && !png) {
    windowIcon = icoLargestImage(icon);
    if (windowIcon.empty()) {
      std::cerr << res.icon << ":0:0: error: the .ico file is damaged\n";
      return false;
    }
  }
#endif
  if (!windowIcon.empty()) {
    std::ostringstream cpp;
    // Meldet sich beim Start bei der Laufzeit (bb_image.h); die braucht dafuer
    // keinen Schalter und bleibt fuer alle Programme dieselbe (SPEED.md)
    cpp << "// Erzeugt von blitzcc -icon: das Fenster-Icon des Programms (PNG oder BMP)\n"
        << "void bb_set_app_icon_(const unsigned char *data, unsigned int size);\n"
        << "static const unsigned char bb_app_icon_bytes_[] = {";
    for (size_t i = 0; i < windowIcon.size(); ++i) {
      if (i % 24 == 0) cpp << "\n";
      cpp << unsigned(uint8_t(windowIcon[i])) << ",";
    }
    cpp << "\n};\nstatic const bool bb_app_icon_set_ = (bb_set_app_icon_(bb_app_icon_bytes_, "
        << windowIcon.size() << "u), true);\n";
    const fs::path src = tmp.dir / "app_icon.cpp";
    if (!writeAllBytes(src, cpp.str())) return false;
    args.push_back(arg(src));
  }

#ifdef _WIN32
  std::ostringstream rc;
  // argv kommt in der ANSI-Codepage; in derselben liest windres die Datei
  const unsigned cp = GetACP();
  rc << "#pragma code_page(" << cp << ")\n";
  if (!icon.empty()) {
    if (!writeAllBytes(tmp.dir / "app.ico", png ? pngAsIco(icon) : icon)) return false;
    // Das erste Icon der EXE zeigen Explorer und Taskleiste; SDL nimmt es fuers Fenster
    rc << "1 ICON \"app.ico\"\n";
  }
  if (!res.version.empty() || !res.product.empty() || !res.company.empty() ||
      !res.copyright.empty()) {
    const std::string exe = ansiPath(outputPath).filename().string() + ".exe";
    rc << "1 VERSIONINFO\n"
       << "FILEVERSION " << ver[0] << "," << ver[1] << "," << ver[2] << "," << ver[3] << "\n"
       << "PRODUCTVERSION " << ver[0] << "," << ver[1] << "," << ver[2] << "," << ver[3] << "\n"
       << "FILEOS 0x40004\nFILETYPE 0x1\nBEGIN\n BLOCK \"StringFileInfo\"\n BEGIN\n"
       << "  BLOCK \"040904B0\"\n  BEGIN\n";
    auto value = [&rc](const char *key, const std::string &v) {
      if (!v.empty()) rc << "   VALUE \"" << key << "\", \"" << rcString(v) << "\"\n";
    };
    value("FileVersion", res.version);
    value("ProductVersion", res.version);
    value("ProductName", res.product);
    value("FileDescription", res.product);
    value("CompanyName", res.company);
    value("LegalCopyright", res.copyright);
    value("OriginalFilename", exe);
    rc << "  END\n END\n BLOCK \"VarFileInfo\"\n BEGIN\n  VALUE \"Translation\", 0x409, 1200\n"
       << " END\nEND\n";
  }
  if (!writeAllBytes(tmp.dir / "app.rc", rc.str())) return false;

  const fs::path windres = resolvePath("tools/mingw64/bin/windres.exe");
  if (!fs::exists(windres)) {
    std::cerr << "[ERROR] windres not found at \"" << ansiString(windres) << "\"\n";
    return false;
  }
  // Im Ordner der Dateien und mit kurzen Namen: kein Umlaut eines
  // Benutzernamens im Temp-Pfad erreicht den Praeprozessor von windres.
  host::Args wr = {arg(windres), arg("-c"), arg(std::to_string(cp).c_str()), arg("-i"),
                   arg("app.rc"), arg("-o"), arg("app.res.o"), arg("-O"), arg("coff")};
  host::RunOptions opt;
  opt.cwd = &tmp.dir;
  opt.noConsole = g_noConsole_;
  if (host::run(wr, opt) != 0) {
    std::cerr << "error: windres could not build the program resources (icon, version)\n";
    return false;
  }
  args.push_back(arg(tmp.dir / "app.res.o"));
#else
  (void)outputPath;
#endif
  return true;
}

// ---- Werkzeuge und Header-Pfade --------------------------------------------
//
// g++, ar und die Schalter, mit denen Programm und fertige Laufzeit gleich
// uebersetzt werden muessen (Header-Pfade, SDL3_ttf).
struct Toolchain {
  fs::path   gpp, ar;
  host::Args includes;   // -I... und -D..., ohne g++ selbst
  fs::path   sdlBase, ttfBase;
  bool       haveTtf = false;
#ifndef _WIN32
  bool       ownSdl = false, ownTtf = false;
#endif
};

static bool findToolchain(Toolchain &tc) {
  using host::arg;
  tc.includes = {arg("-I", resolvePath("src/compiler"))};
#ifdef _WIN32
  tc.gpp = resolvePath("tools/mingw64/bin/g++.exe");
  if (!fs::exists(tc.gpp)) {
    std::cerr << "[ERROR] g++ not found at \"" << ansiString(tc.gpp) << "\"\n";
    return false;
  }
  tc.ar = tc.gpp.parent_path() / "ar.exe";
  tc.sdlBase = resolvePath("libs/sd3/x86_64-w64-mingw32");
  // SDL3_ttf (optional — present after build_windows.bat has run)
  tc.ttfBase = resolvePath("libs/sdl3_ttf/x86_64-w64-mingw32");
  tc.haveTtf = fs::exists(tc.ttfBase / "lib" / "libSDL3_ttf.dll.a");
  tc.includes.push_back(arg("-I", tc.sdlBase / "include"));
  if (tc.haveTtf) tc.includes.push_back(arg("-I", tc.ttfBase / "include"));
#else
  // Unter Linux: g++ aus dem PATH; SDL3 aus build_linux.sh (libs/linux/)
  // oder vom System.
  tc.gpp = host::findInPath("g++");
  if (tc.gpp.empty()) {
    std::cerr << "[ERROR] g++ not found in PATH\n";
    return false;
  }
  tc.ar = host::findInPath("ar");
  tc.sdlBase = resolvePath("libs/linux/sdl3");
  tc.ttfBase = resolvePath("libs/linux/sdl3_ttf");
  tc.ownSdl  = fs::exists(tc.sdlBase / "include" / "SDL3" / "SDL.h");
  tc.ownTtf  = fs::exists(tc.ttfBase / "include" / "SDL3_ttf" / "SDL_ttf.h");
  tc.haveTtf = tc.ownTtf || systemHeader("SDL3_ttf/SDL_ttf.h");
  if (tc.ownSdl) tc.includes.push_back(arg("-I", tc.sdlBase / "include"));
  if (tc.ownTtf) tc.includes.push_back(arg("-I", tc.ttfBase / "include"));
#endif
  if (tc.haveTtf) tc.includes.push_back(arg("-DBB_HAS_SDL3_TTF"));
  return true;
}

// ---- Fertig uebersetzte Laufzeit (SPEED.md) --------------------------------
//
// Was nicht vom Programm abhaengt, uebersetzt blitzcc einmal und linkt es als
// Archiv libbltzrt.a zu jedem Programm: die Fremdbibliotheken stb_image,
// dr_mp3, stb_vorbis (bb_thirdparty.cpp), alle Befehle (bb_runtime.cpp) und der
// Debugger (bb_debug.cpp, nur in einem Debug-Bau gelinkt); das Programm sieht
// davon nur bb_api.h. Ein Stempel - SHA-256 ueber die
// Quellen der Laufzeit, die Schalter und den Compiler - sagt, ob das Archiv
// noch passt; sonst baut blitzcc es vor dem Programm neu. Abgelegt wird es in
// libs/runtime/ von BLTZNXT (das Paket bringt es dort fertig mit), ist das
// nicht beschreibbar, im Zwischenspeicher des Nutzers. BLTZNXT_RUNTIME_DIR
// ersetzt den Ort (Tests). -monolithic baut alles wie bisher in einer Einheit.

static const char *const kRuntimeSources[] = {"bb_thirdparty.cpp", "bb_runtime.cpp", "bb_debug.cpp"};
static const char *const kRuntimeArchive   = "libbltzrt.a";
static const char *const kRuntimeStampFile = "libbltzrt.stamp";

// Optimierung wie beim Release-Programm (Begruendung bei compile); auch ein
// Debug-Build linkt diese Laufzeit (SPEED.md, Frage 5)
static host::Args runtimeFlags() {
  using host::arg;
  host::Args f = {arg("-std=c++17"), arg("-O2"), arg("-fwrapv"), arg("-fno-strict-aliasing")};
#ifdef _WIN32
  f.push_back(arg("-Wa,-mbig-obj"));
#endif
  return f;
}

static std::string runtimeStamp(const Toolchain &tc) {
  bltzsha::Sha256 s;
  auto add = [&s](const void *p, size_t n) { s.update(p, n); s.update("\n", 1); };
  auto addStr = [&add](const std::string &t) { add(t.data(), t.size()); };
  auto addArg = [&add](const host::Arg &a) { add(a.data(), a.size() * sizeof(a[0])); };
  // Nichts davon haengt vom Ort ab: ein Paket bringt die Laufzeit fertig mit,
  // und der Stempel muss auch in einem anderen Ordner noch passen (keine
  // absoluten Pfade, keine Dateizeiten - ein ZIP stellt sie nicht genau her)
  addStr("bltzrt 2");
  for (const auto &a : runtimeFlags()) addArg(a);
  addStr(tc.haveTtf ? "ttf" : "no-ttf");
#ifndef _WIN32
  addStr(std::string(tc.ownSdl ? "own-sdl" : "system-sdl") + (tc.ownTtf ? " own-ttf" : ""));
#endif
  // Der Compiler: Name und Groesse von g++ (unter Linux das eigentliche
  // Programm hinter dem Link, z. B. g++-13); ein anderes MinGW oder ein
  // Update des System-g++ baut die Laufzeit neu
  std::error_code ec;
  const fs::path gppReal = fs::weakly_canonical(tc.gpp, ec);
  addStr(gppReal.filename().u8string());
  addStr(std::to_string(fs::file_size(gppReal, ec)));
  // Die Quellen der Laufzeit: alles, was ihre Uebersetzungseinheiten und die
  // Header des Programms ueber #include "..." erreichen. Die Header nur des
  // Compilers (emitter.h, parser.h, ...) gehoeren nicht dazu - eine Aenderung
  // am Compiler baut die Laufzeit nicht neu.
  const fs::path compilerDir = resolvePath("src/compiler").lexically_normal();
  std::vector<fs::path> todo;
  for (const char *name : kRuntimeSources) todo.push_back(compilerDir / name);
  todo.push_back(compilerDir / "bb_runtime.h");
  todo.push_back(compilerDir / "bb_plugin.h");
  std::set<fs::path> files;
  static const std::regex include(R"re(^\s*#\s*include\s*"([^"]+)")re");
  while (!todo.empty()) {
    const fs::path f = todo.back().lexically_normal();
    todo.pop_back();
    if (!files.insert(f).second) continue;
    std::ifstream in(f, std::ios::binary);
    for (std::string line; std::getline(in, line);) {
      std::smatch m;
      if (std::regex_search(line, m, include)) {
        const fs::path next = f.parent_path() / fs::u8path(m[1].str());
        if (fs::is_regular_file(next, ec)) todo.push_back(next);
      }
    }
  }
  for (const auto &f : files) {   // std::set: feste Reihenfolge
    addStr(f.lexically_relative(compilerDir.parent_path()).generic_u8string());
    addStr(bltzsha::fileHex(f));
  }
  return s.hex();
}

static std::string readSmallFile(const fs::path &p) {
  std::ifstream in(p, std::ios::binary);
  std::string s((std::istreambuf_iterator<char>(in)), std::istreambuf_iterator<char>());
  while (!s.empty() && (s.back() == '\n' || s.back() == '\r')) s.pop_back();
  return s;
}

static bool runtimeReady(const fs::path &dir, const std::string &stamp) {
  std::error_code ec;
  return fs::is_regular_file(dir / kRuntimeArchive, ec) &&
         readSmallFile(dir / kRuntimeStampFile) == stamp;
}

static fs::path userRuntimeCache() {
#ifdef _WIN32
  if (const wchar_t *p = _wgetenv(L"LOCALAPPDATA"); p && *p)
    return fs::path(p) / "BLTZNXT" / "runtime";
#else
  if (const char *x = std::getenv("XDG_CACHE_HOME"); x && *x)
    return fs::path(x) / "bltznxt" / "runtime";
  if (const char *h = std::getenv("HOME"); h && *h)
    return fs::path(h) / ".cache" / "bltznxt" / "runtime";
#endif
  return fs::temp_directory_path() / "bltznxt-runtime";
}

// Uebersetzt die Quellen in work/ und packt sie zu work/libbltzrt.a
static bool buildRuntimeIn(const Toolchain &tc, const fs::path &work) {
  using host::arg;
  host::RunOptions opt;
  opt.noConsole = g_noConsole_;
  host::Args ar = {arg(tc.ar), arg("rcs"), arg(work / kRuntimeArchive)};
  for (const char *name : kRuntimeSources) {
    const fs::path src = resolvePath("src/compiler") / name;
    const fs::path obj = work / fs::path(name).replace_extension(".o");
    host::Args args = {arg(tc.gpp)};
    for (const auto &a : runtimeFlags()) args.push_back(a);
    for (const auto &a : tc.includes) args.push_back(a);
    args.push_back(arg("-DBB_PREBUILT_RUNTIME"));
    // Ein Befehl ohne Deklaration in bb_api.h waere fuer das Programm
    // unsichtbar; g++ bricht dann hier ab statt erst beim Programm (SPEED.md)
    if (std::strcmp(name, "bb_runtime.cpp") == 0)
      args.push_back(arg("-Werror=missing-declarations"));
    for (const auto &a : {arg("-c"), arg(src), arg("-o"), arg(obj)}) args.push_back(a);
    if (host::run(args, opt) != 0) {
      std::cerr << "[ERROR] cannot compile the runtime (" << name << ")\n";
      return false;
    }
    ar.push_back(arg(obj));
  }
  if (host::run(ar, opt) != 0) {
    std::cerr << "[ERROR] cannot pack the runtime library\n";
    return false;
  }
  return true;
}

// Pfad zum passenden Archiv; leer bei einem Fehler (Meldung auf stderr).
// Baut es, wenn keins passt, und meldet das ueber progress bzw. stdout.
static fs::path ensureRuntime(const Toolchain &tc,
                              const std::function<void(const std::string &)> &progress,
                              bool quiet) {
  const std::string stamp = runtimeStamp(tc);
  std::vector<fs::path> dirs;
  if (const char *d = std::getenv("BLTZNXT_RUNTIME_DIR"); d && *d) {
    dirs.push_back(ansiPath(d));
  } else {
    // libs/ neben den Quellen der Laufzeit (src/compiler/../../libs), nicht
    // resolvePath("libs"): das saehe zuerst im Arbeitsordner nach, und ein
    // Projekt mit eigenem libs/-Ordner bekaeme die Laufzeit hineingelegt
    const fs::path libs =
        (resolvePath("src/compiler").lexically_normal().parent_path().parent_path() / "libs")
            .lexically_normal();
    std::error_code ec;
    if (fs::is_directory(libs, ec)) dirs.push_back(libs / "runtime");
    // im gemeinsamen Zwischenspeicher je Stand ein eigener Ordner: mehrere
    // BLTZNXT-Ordner auf einem Rechner nehmen sich nichts weg
    dirs.push_back(userRuntimeCache() / stamp.substr(0, 16));
  }
  for (const auto &d : dirs)
    if (runtimeReady(d, stamp)) return d / kRuntimeArchive;

  if (progress) progress("Building runtime (once)...");
  else if (!quiet) std::cout << "Building runtime (once)...\n";

  for (const auto &d : dirs) {
    std::error_code ec;
    fs::create_directories(d, ec);
    const fs::path work = d / ("build-" + std::to_string(host::processId()));
    fs::remove_all(work, ec);
    if (!fs::create_directories(work, ec) || ec) continue;   // nicht beschreibbar
    if (!buildRuntimeIn(tc, work)) {
      fs::remove_all(work, ec);
      return {};
    }
    // Einsetzen: erst den alten Stempel weg, dann das Archiv, zuletzt der
    // neue Stempel - ein Stempel steht nie neben einem fremden Archiv
    fs::remove(d / kRuntimeStampFile, ec);
    fs::remove(d / kRuntimeArchive, ec);
    ec.clear();
    fs::rename(work / kRuntimeArchive, d / kRuntimeArchive, ec);
    if (ec) {
      // Ein anderes blitzcc linkt gerade mit dem alten Archiv (Windows sperrt
      // es) oder hat inzwischen selbst eingesetzt
      if (runtimeReady(d, stamp)) { fs::remove_all(work, ec); return d / kRuntimeArchive; }
      return work / kRuntimeArchive;   // die eigene Kopie; raeumt der naechste Bau weg
    }
    {
      std::ofstream out(work / kRuntimeStampFile, std::ios::binary);
      out << stamp << "\n";
    }
    fs::rename(work / kRuntimeStampFile, d / kRuntimeStampFile, ec);
    // Reste abgebrochener oder gesperrter Bauten - nur alte: ein anderes
    // blitzcc kann im Nachbarordner gerade selbst bauen
    std::vector<fs::path> stale;
    const auto cutoff = fs::file_time_type::clock::now() - std::chrono::hours(1);
    for (const auto &e : fs::directory_iterator(d, ec)) {
      std::error_code tec;
      if (e.path().filename().u8string().rfind("build-", 0) == 0 && e.path() != work &&
          fs::last_write_time(e.path(), tec) < cutoff && !tec)
        stale.push_back(e.path());
    }
    for (const auto &p : stale) fs::remove_all(p, ec);
    fs::remove_all(work, ec);
    return d / kRuntimeArchive;
  }
  std::cerr << "[ERROR] no writable folder for the runtime library\n";
  return {};
}

class Transpiler {
public:
  // runtimeLib: die fertige Laufzeit (ensureRuntime); leer = -monolithic,
  // alles in einer Einheit wie vor dem Speed-Update
  bool compile(const std::string &cppPath, const std::string &outputPath,
               const Config &cfg, const Toolchain &tc, const fs::path &runtimeLib) const {
    using host::arg;

    // Die Befehlszeile ist eine Liste von Argumenten in der Zeichenbreite des
    // Systems (host::Args), gestartet ohne Shell. Bis BUG-201 wurde sie als
    // std::string gebaut und Byte fuer Byte nach wstring kopiert - jeder
    // Umlaut in einem Pfad kam bei g++ kaputt an.
    const fs::path finalCpp = fs::absolute(ansiPath(cppPath));
    const fs::path finalOut = fs::absolute(ansiPath(outputPath + host::kExeSuffix));
    const fs::path outDir   = ansiPath(outputPath).parent_path();

    // Die SDL-Bibliotheken, die neben das Programm kopiert werden:
    // {Quelle, Name daneben}
    std::vector<std::pair<fs::path, std::string>> beside;

    host::Args args = {arg(tc.gpp), arg("-std=c++17")};
#ifdef _WIN32
    args.push_back(arg("-static"));
#endif
    for (const auto &a : tc.includes) args.push_back(a);
    if (!runtimeLib.empty()) args.push_back(arg("-DBB_PREBUILT_RUNTIME"));
#ifdef _WIN32
    const fs::path &sdlBase  = tc.sdlBase;
    const fs::path &ttfBase  = tc.ttfBase;
    const fs::path sdlImport = sdlBase / "lib" / "libSDL3.dll.a";
    const fs::path ttfImport = ttfBase / "lib" / "libSDL3_ttf.dll.a";
    const bool haveTtf = tc.haveTtf;
    beside.push_back({sdlBase / "bin" / "SDL3.dll", "SDL3.dll"});
    beside.push_back({ttfBase / "bin" / "SDL3_ttf.dll", "SDL3_ttf.dll"});
#else
    const fs::path &sdlBase = tc.sdlBase;
    const fs::path &ttfBase = tc.ttfBase;
    const bool ownSdl = tc.ownSdl, ownTtf = tc.ownTtf, haveTtf = tc.haveTtf;
    // Die eigene SDL liegt wie unter Windows neben dem Programm; das Programm
    // sucht sie dort ($ORIGIN), so laeuft der Ordner auch auf einem anderen
    // Rechner. Kopiert wird die Datei unter ihrem soname.
    if (ownSdl) beside.push_back({sdlBase / "lib" / "libSDL3.so.0", "libSDL3.so.0"});
    if (ownTtf) beside.push_back({ttfBase / "lib" / "libSDL3_ttf.so.0", "libSDL3_ttf.so.0"});
#endif

    if (cfg.debug || cfg.cppDebug || cfg.debugMode) args.push_back(arg("-DBB_DEBUG=1"));
    // Icon und Versionsangaben (-icon, -version, ...); der Ordner bleibt bis
    // nach dem g++-Lauf und verschwindet mit resDir
    ResourceDir resDir;
    if (!prepareResources(cfg.res, outputPath, args, resDir)) return false;
    args.push_back(arg(finalCpp));
    args.push_back(arg("-o"));
    args.push_back(arg(finalOut));
    // Die fertige Laufzeit nach dem Programm, vor SDL und den Systembibliotheken
    if (!runtimeLib.empty()) args.push_back(arg(runtimeLib));

#ifdef _WIN32
    // Link SDL3 (required for graphics/audio/input) and SDL3_ttf when available
    if (fs::exists(sdlImport)) args.push_back(arg(sdlImport));
    if (haveTtf)               args.push_back(arg(ttfImport));
    // winmm for timeBeginPeriod/timeEndPeriod (high-res timer on Windows);
    // Winsock fuer die TCP-Befehle (bb_socket.h), WinHTTP fuer den
    // Listen-Server der Net-Befehle (bb_net.h); opengl32 for 3D (bb_gl_ctx.h)
    for (const char *l : {"-lwinmm", "-lws2_32", "-lwinhttp", "-lopengl32"})
      args.push_back(arg(l));
    // Die Befehle sind nicht mehr inline (SPEED.md): jedes Programm bringt alle
    // mit, auch die mit GDI (Gamma, Systemschriften); bisher kam gdi32 nur
    // mit -mwindows
    args.push_back(arg("-lgdi32"));

    // Ein Programm mit Graphics oder Graphics3D wird ein Fensterprogramm wie
    // in Blitz3D: ohne eigenes Konsolenfenster, das sich sonst beim Start
    // per Doppelklick vor das Spielfenster schiebt und ihm den Fokus nimmt.
    // Print erreicht ein Terminal trotzdem (bbInit haengt sich an die
    // Konsole des Aufrufers), umgeleitete Ausgabe bleibt umgeleitet. Ein
    // reines Textprogramm behaelt seine Konsole.
    {
      std::ifstream in(cppPath, std::ios::binary);
      const std::string src((std::istreambuf_iterator<char>(in)),
                            std::istreambuf_iterator<char>());
      if (src.find("bb_Graphics(") != std::string::npos ||
          src.find("bb_Graphics3D(") != std::string::npos)
        args.push_back(arg("-mwindows"));
    }
#else
    if (ownSdl) args.push_back(arg("-L", sdlBase / "lib"));
    if (ownTtf) args.push_back(arg("-L", ttfBase / "lib"));
    if (haveTtf) args.push_back(arg("-lSDL3_ttf"));
    for (const char *l : {"-lSDL3", "-lGL", "-lpthread", "-ldl"})
      args.push_back(arg(l));
    // Ohne Shell dazwischen kommt $ORIGIN woertlich beim Linker an.
    if (!beside.empty()) args.push_back(arg("-Wl,-rpath,$ORIGIN"));
    // libstdc++ fest einbinden: das Programm laeuft dann auch auf einem
    // System mit aelterer libstdc++. glibc bleibt dynamisch (statisch geht
    // sie mit OpenGL und dlopen nicht).
    args.push_back(arg("-static-libstdc++"));
    args.push_back(arg("-static-libgcc"));
#endif

    // Release optimiert: ohne -O laeuft die Laufzeit in den Headern (Banks
    // hinter unordered_map, Felder mit .at()) um ein Vielfaches langsamer -
    // gemessen an BLTZCRFT Faktor 20 (samples/bltzcrft/PROTOKOLL.md).
    // -fwrapv: ein Ganzzahlueberlauf laeuft wie in Blitz3D ueber, statt
    // undefiniert zu sein, auf das der Optimierer bauen duerfte.
    // -fno-strict-aliasing: die Header lesen Bytes auch ueber andere Typen.
    // Der Debug-Bau nimmt -O1: mit Marken kaum langsamer als -O2, und g++ ist
    // deutlich eher fertig (DEBUGGER.md, Messungen). Nur -cppdebug bleibt
    // unoptimiert, damit gdb etwas zu sehen bekommt.
    if (cfg.cppDebug) {
      args.push_back(arg("-O0"));
      args.push_back(arg("-g"));
    } else {
      args.push_back(arg(cfg.debug ? "-O1" : "-O2"));
    }
    for (const char *o : {"-fwrapv", "-fno-strict-aliasing"})
      args.push_back(arg(o));
#ifdef _WIN32
    // Ein grosses Programm hat mit -g mehr als 32767 Abschnitte in einer
    // Objektdatei; das alte COFF-Format des MinGW-Assemblers bricht dann mit
    // "too many sections" ab (Blox'n'Balls, BUG-231). Das grosse Format
    // kostet nichts und gilt auch fuer Release. ELF kennt die Grenze nicht.
    args.push_back(arg("-Wa,-mbig-obj"));
#endif

    host::RunOptions opt;
    opt.noConsole = g_noConsole_;
    if (host::run(args, opt) != 0) return false;

    // Die SDL-Bibliotheken neben das Programm (non-fatal if absent)
    for (const auto &[from, name] : beside) {
      if (!fs::exists(from)) continue;
      // Erst loeschen: copy_file mit overwrite_existing scheitert unter MinGW
      // an einer vorhandenen Datei mit "File exists" - bis 2026-12-02 blieb so
      // still die alte SDL neben einem neu gebauten Programm liegen
      std::error_code ec;
      fs::remove(outDir / name, ec);
      fs::copy_file(from, outDir / name, ec);
    }

    // Die benutzten Plugins samt ihren Zusatzdateien (PLUGINS.md). Anders als
    // bei SDL ist ein Fehler hier einer: ohne Plugin startet das Programm nicht.
    // Keine Datei darf eine andere ueberschreiben - nicht das Programm, nicht
    // die SDL und nicht die eines anderen Plugins (PL9).
    std::unordered_map<std::string, std::string> placed;   // klein geschrieben -> wer
    placed[toLower(finalOut.filename().u8string())] = "the program";
    for (const auto &[from, name] : beside) placed[toLower(name)] = "BLTZNXT";
    for (const auto &p : pluginRegistry().plugins()) {
      if (!p.used) continue;
      std::vector<std::string> files = {p.info.name + bltzplug::kLibSuffix};
      files.insert(files.end(), p.info.shipFiles.begin(), p.info.shipFiles.end());
      for (const auto &f : files) {
        auto [it, fresh] = placed.emplace(toLower(f), "plugin \"" + p.info.name + "\"");
        if (!fresh) {
          if (it->second == "plugin \"" + p.info.name + "\"") continue;   // zweimal genannt
          std::cerr << "[ERROR] plugin \"" << p.info.name << "\": " << f << " would replace the file of "
                    << it->second << " next to the program\n";
          return false;
        }
      }
      for (const auto &f : files) {
        std::error_code ec;
        // Erst loeschen: copy_file mit overwrite_existing scheitert unter
        // MinGW an einer vorhandenen Datei mit "File exists"
        const fs::path to = outDir / fs::u8path(f);
        fs::remove(to, ec);
        ec.clear();
        fs::copy_file(p.dir / fs::u8path(f), to, ec);
        if (ec) {
          std::cerr << "[ERROR] plugin \"" << p.info.name << "\": cannot copy " << f
                    << " next to the program: " << ec.message() << "\n";
          return false;
        }
      }
    }
    return true;
  }

  // Aus der Blitz3D-IDE (Config::ide). Wie blitz/main.cpp des Originals:
  // Fortschritt als Zeilen auf "...", ein Fehler als eine Zeile im Format der
  // IDE, ohne -o und -c laeuft das Programm - im Ordner der Quelldatei, mit
  // den Argumenten nach ihr. Unsere eigenen Ausgaben werden dafuer
  // eingesammelt, damit keine andere Zeile die IDE erreicht.
  //
  // Ohne -o entsteht das Programm in einem eigenen Ordner unter %TEMP% und
  // wird danach geloescht; neben der Quelle bleibt nichts liegen. -d baut so
  // einen Lauf mit Marken (Fehler mit Datei und Zeile) und oeffnet Modus 0 im
  // Fenster; mit -o bleibt es beim Fenster.
  int transpileIde(Config cfg) const {
    std::ostream ide(std::cout.rdbuf());
    std::ostringstream log;
    std::streambuf *oldOut = std::cout.rdbuf(log.rdbuf());
    std::streambuf *oldErr = std::cerr.rdbuf(log.rdbuf());

    const fs::path src = fs::absolute(ansiPath(cfg.inputPath));
    const bool run = cfg.outputName.empty() && !cfg.compileOnly;
    fs::path tmp;
    if (cfg.outputName.empty()) {
      fs::path dirName = src.stem();
      dirName += "-" + std::to_string(host::processId());
      tmp = fs::temp_directory_path() / "bltznxt-ide" / dirName;
      std::error_code ec;
      fs::create_directories(tmp, ec);
      cfg.outputName = ansiString(tmp / src.stem());
    } else if (cfg.outputName.size() > 4 &&
               toUpper(cfg.outputName.substr(cfg.outputName.size() - 4)) == ".EXE") {
      cfg.outputName.resize(cfg.outputName.size() - 4);   // die IDE gibt "x.exe"
    }
    auto cleanup = [&tmp] {
      std::error_code ec;
      if (!tmp.empty()) fs::remove_all(tmp, ec);
    };

    cfg.ide = false;
    cfg.quiet = true;
    cfg.debugMode = cfg.debug;   // "Debug enabled": Modus 0 im Fenster (BUG-208)
    cfg.debug = cfg.debug && run;   // ein Programm zum Weitergeben nie mit Marken
    g_noConsole_ = true;

    if (!cfg.veryQuiet) {
      ide << "Compiling..." << std::endl;
      cfg.progress = [&ide](const std::string &phase) { ide << phase << std::endl; };
    }
    const int rc = transpile(cfg);
    std::cout.rdbuf(oldOut);
    std::cerr.rdbuf(oldErr);

    if (rc != 0) {
      std::string msg = ideError(log.str());
      if (rc == 2 && msg == "compilation failed")
        msg = "C++ compilation failed - run blitzcc from a terminal to see why";
      ide << msg << std::endl;
      cleanup();
      return -1;
    }
    if (!run) {
      if (!cfg.compileOnly && !cfg.veryQuiet)
        ide << "Creating executable \"" << cfg.outputName << host::kExeSuffix << "\"..."
            << std::endl;
      cleanup();
      return 0;
    }

    if (!cfg.veryQuiet) ide << "Executing..." << std::endl;

    // Das Programm mit eigenem Fenster; ein Textprogramm bekommt seine
    // eigene Konsole, weil blitzcc selbst keine hat. blitzcc wartet, damit
    // der Ordner danach geloescht werden kann.
    // Absolut: unter Linux sucht execvp ein Programm ohne '/' sonst im PATH.
    host::Args args = {host::arg(fs::absolute(ansiPath(cfg.outputName + host::kExeSuffix)))};
    for (const auto &a : cfg.progArgs) args.push_back(ansiPath(a).native());
    const fs::path dir = src.parent_path();
    host::RunOptions opt;
    opt.cwd = &dir;
    opt.foreground = true;   // sonst gehen die Fenster hinter der IDE auf
    host::run(args, opt);
    cleanup();
    return 0;
  }

  // Returns: 0 = success, 1 = parse error, 2 = compile error
  int transpile(const Config &cfg) const {
    if (cfg.ide) return transpileIde(cfg);
    std::string output = cfg.outputName;
    if (output.empty()) {
      const fs::path p = ansiPath(cfg.inputPath);
      output = ansiString(p.parent_path() / p.stem());
    }

    if (!cfg.quiet)
      std::cout << "Building: " << cfg.inputPath << " -> " << output
                << host::kExeSuffix << "\n";

    // Fortschritt je Phase; der g++-Lauf ist die lange
    auto step = [&cfg](const char *phase) { if (cfg.progress) cfg.progress(phase); };

    // Preprocess
    step("Parsing...");
    std::vector<std::string> included;
    Preprocessor preproc;
    SourceMap    srcMap;
    srcMap.setMainFile(cfg.inputPath);
    std::string src = preproc.process(cfg.inputPath, included, srcMap);
    if (preproc.hasErrors()) return 1;
    // Leer ist nur dann ein Fehler, wenn die Datei fehlt: eine Datei mit 0
    // Bytes nimmt das Original als leeres Programm an, so wie
    // tutorials/basic_tuts/hello.bb der Installation (BUG-110).
    if (src.empty() && !std::ifstream(cfg.inputPath).is_open()) {
      std::cerr << cfg.inputPath << ":0:0: error: could not read file\n";
      return 1;
    }

    // Lex
    Lexer lexer(src, srcMap);
    auto  tokens = lexer.tokenize();
    if (lexer.hasErrors()) return 1;

    // Parse — the map turns stream lines back into file:line for diagnostics
    Parser parser;
    auto   ast = parser.parse(tokens, srcMap);
    if (parser.hasErrors()) return 1;

    // Semantic check: unknown function/command names (WEAK-03 Stufe 1)
    step("Checking...");
    scanPlugins(cfg.inputPath);
    Analyzer analyzer;
    // vor der Pruefung: die Konstanten muessen als Const dastehen (PL6)
    const int constErrors = addPluginConstants(ast.get(), tokens, srcMap);
    int semanticErrors = constErrors + checkCalls(ast.get(), srcMap) +
                         checkGosubScope(ast->nodes, srcMap) +
                         analyzer.analyze(ast.get(), srcMap);
    if (semanticErrors > 0) return 1;

    // Emit C++17
    step("Generating C++...");
    Emitter emitter;
    emitter.setVersion(kVersion);
    if (cfg.debug) {
      // Anzeigen wie ein Include es schreibt, relativ zur Hauptdatei; was
      // ausserhalb liegt, mit dem blossen Namen
      const fs::path dir = fs::absolute(ansiPath(cfg.inputPath)).lexically_normal().parent_path();
      emitter.setDebug(&srcMap, [dir](const std::string &file) {
        const fs::path full = fs::absolute(ansiPath(file)).lexically_normal();
        fs::path rel = full.lexically_relative(dir);
        if (rel.empty() || *rel.begin() == "..") rel = full.filename();
        // mit "/" auf jedem System
        return std::make_pair(ansiGeneric(rel), ansiString(full));
      });
    }
    emitter.emit(ast.get(), output);

    // Die Plugins, die das Programm braucht: ein nicht freigegebenes ist
    // spaetestens hier ein Fehler (semant.h meldet es schon am Aufruf), und
    // welche es sind, steht in der Ausgabe - auch in der IDE (PL9)
    {
      std::string used;
      for (const auto &p : pluginRegistry().plugins()) {
        if (!p.used) continue;
        if (!p.trusted) {
          std::cerr << cfg.inputPath << ":0:0: error: " << PluginRegistry::untrustedText(p) << "\n";
          try { fs::remove(ansiPath(output + ".cpp")); } catch (...) {}
          return 1;
        }
        used += (used.empty() ? "" : ", ") + p.info.name +
                (p.info.version.empty() ? "" : " " + p.info.version) +
                (p.local ? " (from the project)" : " (installed)");
      }
      if (!used.empty()) {
        if (cfg.progress) cfg.progress("Using plugins: " + used + "...");
        else if (!cfg.quiet) std::cout << "Using plugins: " << used << "\n";
      }
    }

    // Transpile-only mode: skip compilation, keep the .cpp
    if (cfg.compileOnly) {
      if (!cfg.quiet)
        std::cout << "Success: " << output << ".cpp written.\n";
      return 0;
    }

    // Die fertige Laufzeit (SPEED.md); beim ersten Bau oder nach einer
    // Aenderung an ihren Quellen wird sie hier einmal uebersetzt
    Toolchain tc;
    if (!findToolchain(tc)) return 2;
    fs::path runtimeLib;
    if (!cfg.monolithic) {
      runtimeLib = ensureRuntime(tc, cfg.progress, cfg.quiet);
      if (runtimeLib.empty()) {
        std::cerr << cfg.inputPath << ":0:0: error: runtime library could not be built\n";
        return 2;
      }
    }

    // Compile with MinGW
    step("Compiling C++...");
    if (compile(output + ".cpp", output, cfg, tc, runtimeLib)) {
      if (!cfg.quiet)
        std::cout << "Success: " << output << host::kExeSuffix << " created.\n";
      if (!cfg.cppDebug) {
        try { fs::remove(ansiPath(output + ".cpp")); } catch (...) {}
      }
      return 0;
    } else {
      std::cerr << cfg.inputPath << ":0:0: error: compilation failed\n";
      return 2;
    }
  }
};

// ---- CLI -------------------------------------------------------------------

static void showHelp() {
  std::cout
      << "BlitzNext Compiler (blitzcc) v" << kVersion << "\n"
      << "Usage: blitzcc [options] <file.bb>\n\n"
      << "  -h          Show this help\n"
      << "  -q          Quiet mode\n"
      << "  +q          Very quiet mode\n"
      << "  -c          Transpile only (no compile step)\n"
      << "  -d          Debug build: runtime errors name the file, the line and the\n"
      << "              calls that led there; somewhat slower\n"
      << "  -release    Release build, optimised (-O2; alias for default)\n"
      << "  -cppdebug   For work on BLTZNXT itself: debug info for the generated C++\n"
      << "              (-g), no optimisation, keeps the .cpp\n"
      << "  -monolithic Compile the whole runtime into the program, as before the\n"
      << "              prebuilt runtime library (slower; for comparison)\n"
      << "  -build-runtime  Build the prebuilt runtime library if it is missing or\n"
      << "              out of date, print where it is, and stop\n"
      << "  -v          Show version\n"
      << "  -o <name>   Output executable name (without .exe)\n"
      << "  -icon <file>       Program icon, .ico or .png (window; Windows: also the .exe)\n"
      << "  -version <1.2.3.4> Version information of the .exe (Windows)\n"
      << "  -product <text>    Product name (Windows version information)\n"
      << "  -company <text>    Company or author (Windows version information)\n"
      << "  -copyright <text>  Copyright (Windows version information)\n"
      << "  -k          List all known built-in command names\n"
      << "  +k          List keywords and commands with signatures (Blitz3D format)\n"
      << "  -plugin-check [--write] <dir>\n"
      << "              Check a plugin folder or library and its dependencies; this runs\n"
      << "              the plugin's code. --write then writes <name>.bltzplug, the only\n"
      << "              part of a plugin that compiling, +k and -plugin-list read\n"
      << "  -plugin-list [file]  List the plugins found (for file.bb: also its own) as JSON\n"
      << "  -trust-plugin <dir>  Allow a plugin that comes with a project (plugins/ next\n"
      << "              to the source) on this computer; reads it, runs nothing\n"
      << "  -untrust-plugin <dir>  Take that back\n"
      << "\nEnvironment:\n"
      << "  BLITZPATH   Installation root fallback for toolchain lookup\n"
      << "  BLTZNXT_RUNTIME_DIR  Folder for the prebuilt runtime library (default:\n"
      << "              libs/runtime, else the user's cache folder)\n"
      << "  blitzide    Set by the Blitz3D IDE: run after compiling, errors in\n"
      << "              its format, program arguments after the source file\n";
}

int main(int argc, char **argv) {
  // Der Ordner von blitzcc (unter Windows ueber die Wide-API, BUG-201)
  g_exeDir_ = host::exeDir(argc > 0 ? argv[0] : nullptr);

  Config cfg;
  cfg.ide = std::getenv("blitzide") != nullptr;

  for (int i = 1; i < argc; ++i) {
    std::string arg = argv[i];
    // Aus der IDE gehoert alles nach der Quelldatei dem Programm - dort
    // haengt sie die Programmargumente an (blitz/main.cpp).
    if (cfg.ide && !cfg.inputPath.empty()) { cfg.progArgs.push_back(arg); continue; }
    if      (arg == "-h")                { showHelp(); return 0; }
    else if (arg == "-k")                { listCommands(); return 0; }
    else if (arg == "+k")                { listCommandsBlitz(); return 0; }
    else if (arg == "-plugin-check") {
      const bool write = i + 1 < argc && std::string(argv[i + 1]) == "--write";
      if (write) ++i;
      if (i + 1 >= argc) { std::cerr << "usage: blitzcc -plugin-check [--write] <plugin folder or library>\n"; return 2; }
      const std::string target = ansiPath(argv[++i]).u8string();
      // Schluesselwort: der Lexer entscheidet, wie beim Uebersetzen
      auto isKeyword = [](const std::string &name) {
        SourceMap map;
        Lexer lx(name, map);
        auto toks = lx.tokenize();
        return !toks.empty() && toks[0].type == TokenType::KEYWORD;
      };
      auto builtinsWithPrefix = [](const std::string &prefix) {
        size_t n = 0;
        for (const auto &c : kCommands) if (bltzplug::istarts(c.name, prefix)) ++n;
        return n;
      };
      return bltzcheck::check(target, isKeyword, builtinsWithPrefix, write);
    }
    else if (arg == "-trust-plugin" || arg == "-untrust-plugin") {
      if (i + 1 >= argc) { std::cerr << "usage: blitzcc " << arg << " <plugin folder>\n"; return 2; }
      return bltzcheck::trust(ansiPath(argv[++i]).u8string(), arg == "-trust-plugin");
    }
    else if (arg == "-plugin-list") {
      // Ohne Quelldatei nur die Plugins von BLTZNXT, wie -k und +k
      std::string src;
      if (i + 1 < argc && argv[i + 1][0] != '-') src = argv[++i];
      scanPlugins(src, /*warn=*/false);
      bltzcheck::list(pluginRegistry());
      return 0;
    }
    else if (arg == "-q")                  cfg.quiet       = true;
    else if (arg == "+q")                { cfg.quiet = true; cfg.veryQuiet = true; }
    else if (arg == "-c")                  cfg.compileOnly = true;
    else if (arg == "-d")                  cfg.debug       = true;
    else if (arg == "-cppdebug")           cfg.cppDebug    = true;
    else if (arg == "-release")            cfg.debug       = cfg.cppDebug = false;
    else if (arg == "-monolithic")         cfg.monolithic  = true;
    else if (arg == "-build-runtime") {
      // Nur die fertige Laufzeit bauen bzw. pruefen (Paketbau, SPEED.md)
      Toolchain tc;
      if (!findToolchain(tc)) return 2;
      const fs::path lib = ensureRuntime(tc, nullptr, cfg.quiet);
      if (lib.empty()) return 2;
      if (!cfg.quiet) std::cout << "Runtime: " << ansiString(lib) << "\n";
      return 0;
    }
    else if (arg == "-v") { std::cout << "BlitzNext v" << kVersion << "\n"; return 0; }
    else if (arg == "-o" && i + 1 < argc)  cfg.outputName  = argv[++i];
    else if (arg == "-icon" && i + 1 < argc)      cfg.res.icon      = argv[++i];
    else if (arg == "-version" && i + 1 < argc)   cfg.res.version   = argv[++i];
    else if (arg == "-product" && i + 1 < argc)   cfg.res.product   = argv[++i];
    else if (arg == "-company" && i + 1 < argc)   cfg.res.company   = argv[++i];
    else if (arg == "-copyright" && i + 1 < argc) cfg.res.copyright = argv[++i];
    else if (arg[0] != '-' && arg[0] != '+') cfg.inputPath = arg;
  }
  // "-o name.exe" nimmt das Original woertlich; ".exe" haengen wir unten
  // selbst an, also hier abschneiden - sonst entstand "name.exe.exe", und wer
  // danach name.exe startete, startete die alte (BUG-194).
  if (cfg.outputName.size() > 4 &&
      toUpper(cfg.outputName.substr(cfg.outputName.size() - 4)) == ".EXE")
    cfg.outputName.resize(cfg.outputName.size() - 4);

  // Ohne Quelldatei: mit -q oder aus der IDE nur die Umgebung pruefen und
  // bei Erfolg schweigen, wie das Original. Die IDE ruft beim Start genau
  // das auf und beendet sich bei jeder Ausgabe.
  if (cfg.inputPath.empty()) {
    if (cfg.quiet || cfg.ide) {
      const std::string problem = toolchainProblem();
      if (problem.empty()) return 0;
      std::cout << problem << "\n";
      return 1;
    }
    showHelp();
    return 1;
  }

  Transpiler t;
  return t.transpile(cfg);
}
