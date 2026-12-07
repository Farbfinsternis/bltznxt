// Der Debugger in der Laufzeit (DEBUGGER.md, DB2): Verbindung zur IDE, Debug
// Adapter Protocol, Haltepunkte, Schritte, Anhalten - und der Fehlertext mit
// Ort, den ein Debug-Bau auch ohne Debugger schreibt. Die Werte stehen in
// bb_debug_values.h.
//
// Drittes Mitglied von libbltzrt.a. Nur ein Programm mit "blitzcc -d" ruft
// bb_dbg_start_, nur dort kommt diese Datei in die EXE.
//
// Zwei Threads: das Programm laeuft im Hauptthread und wartet an einer Marke,
// solange es angehalten ist. Ein zweiter Thread bedient die Verbindung und
// liest Rahmen und Tabellen nur, waehrend der Hauptthread steht.

#ifdef _WIN32
#include <winsock2.h>   // vor jedem windows.h
#include <ws2tcpip.h>
#else
#include <arpa/inet.h>
#include <netinet/in.h>
#include <netinet/tcp.h>
#include <sys/socket.h>
#include <sys/time.h>
#include <unistd.h>
#endif

#include <algorithm>
#include <chrono>
#include <climits>
#include <condition_variable>
#include <cstdlib>
#include <cstring>
#include <iostream>
#include <mutex>
#include <thread>

#include "bb_debug.h"
#include "bb_debug_values.h"
#include "bb_json.h"
#include "bb_path.h"   // bb_utf8_

void bbEnd();

namespace {

// ---- Fehlertext mit Ort ----

std::string place(const bb_dbg_frame_ &f) {
  const int n = f.mark;
  if (n < 0 || n >= bb_dbg_tables_.nmarks) return "";
  const bb_dbg_mark_ &m = bb_dbg_tables_.marks[n];
  return std::string(" (") + bb_dbg_tables_.files[m.file].name + ", line " + std::to_string(m.line) + ")";
}

const char *function_name(const bb_dbg_frame_ &f) {
  return *f.func->name ? f.func->name : "main program";
}

std::string error_lines(const std::string &msg) {
  std::string out = "Runtime Error: " + msg;
  const bb_dbg_frame_ *top = bb_dbg_top_;
  if (!top) return out + "\n";
  out += place(*top) + "\n";
  if (!top->up) return out;   // im Hauptprogramm: der Ort steht schon da
  // Bei einer endlosen Rekursion sind es Zehntausende: die innersten zwanzig
  // und das Hauptprogramm genuegen
  int shown = 0, skipped = 0;
  for (const bb_dbg_frame_ *f = top; f; f = f->up) {
    if (shown >= 20 && f->up) { ++skipped; continue; }
    if (skipped) out += "  ... " + std::to_string(skipped) + " more\n";
    out += std::string("  in ") + function_name(*f) + place(*f) + "\n";
    ++shown;
  }
  return out;
}

// ---- Socket ----

#ifdef _WIN32
using socket_t = SOCKET;
constexpr socket_t kNoSocket = INVALID_SOCKET;
void close_socket(socket_t s) { closesocket(s); }
#else
using socket_t = int;
constexpr socket_t kNoSocket = -1;
void close_socket(socket_t s) { close(s); }
#endif

// Verbindet sich mit dem eigenen Rechner, nie mit einem anderen
socket_t connect_local(int port) {
#ifdef _WIN32
  WSADATA d;
  if (WSAStartup(MAKEWORD(2, 2), &d) != 0) return kNoSocket;
  // nicht vererben: ein mit ExecFile gestartetes Programm hielte sie offen
  const socket_t s = WSASocketW(AF_INET, SOCK_STREAM, IPPROTO_TCP, nullptr, 0,
                                WSA_FLAG_OVERLAPPED | WSA_FLAG_NO_HANDLE_INHERIT);
#else
  const socket_t s = socket(AF_INET, SOCK_STREAM | SOCK_CLOEXEC, 0);
#endif
  if (s == kNoSocket) return kNoSocket;
  sockaddr_in a{};
  a.sin_family = AF_INET;
  a.sin_port = htons(static_cast<unsigned short>(port));
  a.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
  if (connect(s, reinterpret_cast<sockaddr *>(&a), sizeof a) != 0) { close_socket(s); return kNoSocket; }
  int one = 1;
  setsockopt(s, IPPROTO_TCP, TCP_NODELAY, reinterpret_cast<const char *>(&one), sizeof one);
  // Nimmt die Gegenseite nichts mehr ab, gilt die Verbindung als verloren;
  // sonst bliebe ein Programm mit viel DebugLog in send haengen
#ifdef _WIN32
  DWORD wait = 5000;
#else
  timeval wait{5, 0};
#endif
  setsockopt(s, SOL_SOCKET, SO_SNDTIMEO, reinterpret_cast<const char *>(&wait), sizeof wait);
  return s;
}

// ---- JSON schreiben ----

std::string json_text(const std::string &utf8) {
  std::string out = "\"";
  for (unsigned char c : utf8) {
    if (c == '"' || c == '\\') { out += '\\'; out += static_cast<char>(c); }
    else if (c < 0x20) {
      char buf[8];
      std::snprintf(buf, sizeof buf, "\\u%04x", c);
      out += buf;
    } else out += static_cast<char>(c);
  }
  return out + "\"";
}

// ---- Zustand ----

enum : unsigned char { kBreak = 1, kArmed = 2 };   // Bits in bb_dbg_stops_

struct Debugger {
  socket_t   sock = kNoSocket;
  std::mutex send_lock;   // beide Threads senden
  int        seq = 0;

  std::mutex              lock;   // alles Folgende ausser den atomaren Werten
  std::condition_variable wake;
  bool connected  = false;
  bool configured = false;   // configurationDone: das Programm darf loslaufen
  bool halted     = false;
  bool go         = false;   // der Hauptthread soll weiterlaufen
  bool front      = false;   // vorher soll er sein Fenster hinter die IDE stellen
  bool failed     = false;   // angehalten wegen eines Laufzeitfehlers
  int  line_base = 1, col_base = 1;

  // Halte an jeder Marke, deren Aufruftiefe hoechstens so gross ist; -1: nur an
  // Haltepunkten. Hinein: INT_MAX, ueber: die eigene Tiefe, hinaus: eins weniger.
  std::atomic<int>  depth_limit{-1};
  std::atomic<bool> pausing{false};   // "Anhalten": wirkt auch in einem Wartebefehl
  std::atomic<bool> quit{false};      // "Beenden"
  std::atomic<const char *> why{"step"};   // Grund zum depth_limit
};

// Nie freigegeben: der zweite Thread kann noch laufen, waehrend exit() die
// globalen Objekte abbaut
Debugger &dbg() {
  static Debugger &d = *new Debugger;
  return d;
}

// ---- Senden ----

bool send_all(const std::string &data) {
  Debugger &d = dbg();
  size_t done = 0;
  while (done < data.size()) {
#ifdef _WIN32
    const int n = send(d.sock, data.data() + done, static_cast<int>(data.size() - done), 0);
#else
    const ssize_t n = send(d.sock, data.data() + done, data.size() - done, MSG_NOSIGNAL);
#endif
    if (n <= 0) return false;
    done += static_cast<size_t>(n);
  }
  return true;
}

// fields: alles nach "seq", ohne die Klammern
void send_message(const std::string &fields) {
  Debugger &d = dbg();
  std::lock_guard<std::mutex> g(d.send_lock);
  if (d.sock == kNoSocket) return;
  const std::string body = "{\"seq\":" + std::to_string(++d.seq) + "," + fields + "}";
  if (!send_all("Content-Length: " + std::to_string(body.size()) + "\r\n\r\n" + body))
    shutdown(d.sock, 2);   // recv im zweiten Thread endet und raeumt auf
}

void send_event(const char *name, const std::string &body = "") {
  send_message(std::string("\"type\":\"event\",\"event\":\"") + name + "\"" +
               (body.empty() ? "" : ",\"body\":" + body));
}

// ---- Marken ----

void arm_all(bool on) {
  for (int i = 0; i < bb_dbg_tables_.nmarks; ++i) {
    if (on) bb_dbg_stops_[i].fetch_or(kArmed, std::memory_order_relaxed);
    else    bb_dbg_stops_[i].fetch_and(static_cast<unsigned char>(~kArmed), std::memory_order_relaxed);
  }
}

// Bis zu welcher Tiefe angehalten wird; -1 laeuft bis zum naechsten Haltepunkt
void run_until(int limit, const char *why, bool pausing = false) {
  Debugger &d = dbg();
  d.why = why;
  d.pausing = pausing;
  d.depth_limit = limit;
  arm_all(limit >= 0);
}

// ---- Hauptthread ----

// "Beenden" aus der IDE: aufraeumen wie End
[[noreturn]] void leave() {
  bbEnd();
  std::exit(0);
}

// Haelt das Programm an, bis die IDE es weiterlaufen laesst. Der Hauptthread
// bedient dabei das Fenster; nach einem Zugriffsfehler oder Stapelueberlauf
// wartet er nur noch.
void halt(const char *reason, const std::string &description = "", const std::string &text = "") {
  Debugger &d = dbg();
  {
    std::lock_guard<std::mutex> l(d.lock);
    if (!d.connected) return;
  }
  const auto since = std::chrono::steady_clock::now();
#ifdef _WIN32
  AllowSetForegroundWindow(ASFW_ANY);   // sonst darf die IDE beim Halt nicht nach vorn
#endif
  std::cout.flush();   // was das Programm bis hier geschrieben hat, soll man sehen
  const bool window = bb_halt_hook_ && !bb_crashed_;
  if (window) bb_halt_hook_(bb_halt_::Begin);
  {
    std::unique_lock<std::mutex> l(d.lock);
    d.depth_limit = -1;
    d.pausing = false;
    d.failed = std::strcmp(reason, "exception") == 0;
    d.halted = true;
    nodes.clear();   // die Nummern vom letzten Halt gelten nicht mehr
    // "Beenden" kann gekommen sein, seit die Marke nachgesehen hat: dann nicht
    // mehr warten, es weckt niemand mehr
    d.go = d.quit;
    d.front = false;
    if (!d.go) {
      std::string body = std::string("{\"reason\":\"") + reason + "\",\"threadId\":1,\"allThreadsStopped\":true";
      if (!description.empty()) body += ",\"description\":" + json_text(description);
      if (!text.empty()) body += ",\"text\":" + json_text(bb_utf8_(text));
      // Noch unter der Sperre: auf eine Anfrage, die gleich darauf kommt, steht
      // "halted" schon
      send_event("stopped", body + "}");
    }
    auto over = [&d] { return d.go || !d.connected; };
    if (!window) d.wake.wait(l, over);
    while (!d.wake.wait_for(l, std::chrono::milliseconds(15), over)) {
      const bool front = d.front;
      l.unlock();
      const bool open = bb_halt_hook_(bb_halt_::Wait);
      if (front) bb_halt_hook_(bb_halt_::Front);
      l.lock();
      if (front) {
        d.front = false;
        d.wake.notify_all();
      }
      if (!open) d.quit = d.go = true;   // Fenster geschlossen: beenden
    }
    d.halted = false;
  }
  if (window) bb_halt_hook_(bb_halt_::End);
  bb_halted_ms_ += std::chrono::duration_cast<std::chrono::milliseconds>(
      std::chrono::steady_clock::now() - since).count();
  if (d.quit && !d.failed) leave();
}

// Waehrend das Programm wartet (Delay, WaitKey, Flip, ...)
void tick() {
  Debugger &d = dbg();
  if (d.quit) leave();
  if (d.pausing) halt("pause");
}

std::string on_error(const std::string &msg) {
  const std::string text = error_lines(msg);
  // Erst ansehen lassen, dann beenden. Ein zweiter Fehler waehrend des Endes
  // haelt nicht noch einmal.
  static bool once = false;
  if (!once) {
    once = true;
    if (!dbg().quit) halt("exception", "Runtime Error", msg);
  }
  return text;
}

bool on_log(const std::string &text) {
  Debugger &d = dbg();
  {
    std::lock_guard<std::mutex> l(d.lock);
    if (!d.connected) return false;
  }
  std::string body = "{\"category\":\"console\",\"output\":" + json_text(bb_utf8_(text) + "\n");
  if (const bb_dbg_frame_ *f = bb_dbg_top_; f && f->mark >= 0) {
    const bb_dbg_mark_ &m = bb_dbg_tables_.marks[f->mark];
    const bb_dbg_file_ &file = bb_dbg_tables_.files[m.file];
    body += ",\"line\":" + std::to_string(m.line - 1 + d.line_base) + ",\"source\":{\"name\":" +
            json_text(bb_utf8_(file.name)) + ",\"path\":" + json_text(bb_utf8_(file.path)) + "}";
  }
  send_event("output", body + "}");
  return true;
}

void on_stop() { halt("breakpoint", "Stop"); }

// Die Zeilen des Originals, soweit es sie hier gibt (bbRuntimeStats)
void on_stats() {
  int alive = 0;
  for (int i = 0; i < bb_dbg_tables_.ntypes; ++i)
    for (void *o = bb_dbg_tables_.types[i]->first(); o; o = bb_dbg_tables_.types[i]->next(o)) ++alive;
  bb_DebugLog("Active objects :" + std::to_string(alive));
}

bb_debugger_hooks_ hooks = {on_error, on_log, on_stop, on_stats, nullptr, false};

// ---- Anfragen (zweiter Thread) ----

struct Request {
  int             seq;
  std::string     command;
  const bb_Json_ &args;
};

void respond(const Request &r, const std::string &body = "") {
  send_message("\"type\":\"response\",\"request_seq\":" + std::to_string(r.seq) +
               ",\"success\":true,\"command\":" + json_text(r.command) + (body.empty() ? "" : ",\"body\":" + body));
}

void refuse(const Request &r, const std::string &why) {
  send_message("\"type\":\"response\",\"request_seq\":" + std::to_string(r.seq) +
               ",\"success\":false,\"command\":" + json_text(r.command) + ",\"message\":" + json_text(why));
}

// Zwei Schreibweisen desselben Pfads: unter Windows sind "/" und "\" gleich und
// Gross- und Kleinschreibung egal (ASCII genuegt: beide kommen von der IDE)
std::string path_key(std::string p) {
#ifdef _WIN32
  for (char &c : p) {
    if (c == '\\') c = '/';
    else if (c >= 'A' && c <= 'Z') c = static_cast<char>(c - 'A' + 'a');
  }
#endif
  return p;
}

std::string source_of(int file) {
  const bb_dbg_file_ &f = bb_dbg_tables_.files[file];
  return "{\"name\":" + json_text(bb_utf8_(f.name)) + ",\"path\":" + json_text(bb_utf8_(f.path)) + "}";
}

// Ersetzt die Haltepunkte einer Datei. Steht auf der Zeile keine Anweisung,
// rueckt der Haltepunkt auf die naechste; die Antwort nennt die echte Stelle.
void set_breakpoints(const Request &r) {
  const Debugger &d = dbg();
  const bb_dbg_program_ &t = bb_dbg_tables_;
  const std::string want = path_key(r.args["source"]["path"].str);
  int file = -1;
  for (int i = 0; i < t.nfiles; ++i)
    if (path_key(bb_utf8_(t.files[i].path)) == want) file = i;
  if (file >= 0)
    for (int i = 0; i < t.nmarks; ++i)
      if (t.marks[i].file == file)
        bb_dbg_stops_[i].fetch_and(static_cast<unsigned char>(~kBreak), std::memory_order_relaxed);

  std::string list;
  const bb_Json_ &points = r.args["breakpoints"];
  for (int k = 0; k < static_cast<int>(points.size()); ++k) {
    const int line = points[k]["line"].i(0) - d.line_base + 1;
    const int col  = points[k]["column"].has() ? points[k]["column"].i(0) - d.col_base + 1 : 0;
    const bb_dbg_mark_ *best = nullptr;
    auto key = [](const bb_dbg_mark_ &m) { return std::make_pair(m.line, static_cast<int>(m.col)); };
    if (file >= 0)
      for (int i = 0; i < t.nmarks; ++i) {
        const bb_dbg_mark_ &m = t.marks[i];
        if (m.file != file || key(m) < std::make_pair(line, col)) continue;
        if (!best || key(m) < key(*best)) best = &m;
      }
    if (!list.empty()) list += ",";
    if (!best) {
      list += "{\"verified\":false,\"message\":\"No statement here\"}";
      continue;
    }
    // Alle Marken dieser Stelle: eine zweimal eingebundene Datei hat zwei
    for (int i = 0; i < t.nmarks; ++i)
      if (t.marks[i].file == file && key(t.marks[i]) == key(*best))
        bb_dbg_stops_[i].fetch_or(kBreak, std::memory_order_relaxed);
    list += "{\"verified\":true,\"line\":" + std::to_string(best->line - 1 + d.line_base) +
            ",\"column\":" + std::to_string(best->col - 1 + d.col_base) + ",\"source\":" + source_of(file) + "}";
  }
  respond(r, "{\"breakpoints\":[" + list + "]}");
}

void stack_trace(const Request &r) {
  const Debugger &d = dbg();
  const int start = std::max(r.args["startFrame"].i(0), 0);
  const int levels = r.args["levels"].i(0) > 0 ? r.args["levels"].i(0) : INT_MAX;
  std::string list;
  int k = 0;
  // Die Nummer eines Rahmens ist seine Tiefe + 1: gleich, solange er besteht
  for (const bb_dbg_frame_ *f = bb_dbg_top_; f; f = f->up, ++k) {
    if (k < start || k - start >= levels) continue;
    if (!list.empty()) list += ",";
    list += "{\"id\":" + std::to_string(f->depth + 1) + ",\"name\":" + json_text(bb_utf8_(function_name(*f)));
    if (const int n = f->mark; n >= 0) {
      const bb_dbg_mark_ &m = bb_dbg_tables_.marks[n];
      list += ",\"line\":" + std::to_string(m.line - 1 + d.line_base) +
              ",\"column\":" + std::to_string(m.col - 1 + d.col_base) + ",\"source\":" + source_of(m.file);
    } else {
      list += ",\"line\":0,\"column\":0";
    }
    list += "}";
  }
  respond(r, "{\"stackFrames\":[" + list + "],\"totalFrames\":" + std::to_string(k) + "}");
}

// ---- Werte ----

// Der Aufruf zu einer Nummer aus stackTrace; ohne Nummer der innerste
const bb_dbg_frame_ *frame_of(const bb_Json_ &id) {
  const bb_dbg_frame_ *f = bb_dbg_top_;
  if (id.has()) while (f && f->depth + 1 != id.i(0)) f = f->up;
  return f;
}

// "value", "type" und was sich aufklappen laesst; key heisst das erste Feld
std::string describe(const Value &v, const char *key) {
  std::string text, type;
  int ref = 0;
  size_t indexed = 0;
  const bb_dbg_struct_ *s = nullptr;
  if (is_array(v)) {
    text = bounds(*v.type, v.at);
    type = type_name(*v.type);
    indexed = v.type->size(v.at);
    if (indexed) ref = open_node({Node::Array, nullptr, nullptr, v});
  } else if (!v.object && is_scalar(*v.type)) {
    text = scalar_text(*v.type, v.at);
    type = type_name(*v.type);
  } else if (void *o = object_of(v, s)) {
    text = preview(*s, o);
    type = s->name;
    Node n{Node::Object, nullptr, s, v};
    n.value.at = o;
    if (s->nfields) ref = open_node(n);
  } else {
    text = "Null";
    type = v.type->type->name;
  }
  std::string out = std::string("\"") + key + "\":" + json_text(text) + ",\"type\":" + json_text(type) +
                    ",\"variablesReference\":" + std::to_string(ref);
  if (indexed) out += ",\"indexedVariables\":" + std::to_string(indexed);
  return out;
}

void scopes(const Request &r) {
  const bb_dbg_frame_ *f = frame_of(r.args["frameId"]);
  if (!f) { refuse(r, "No such call"); return; }
  std::string list;
  auto add = [&](const char *name, Node::What what, int count) {
    if (!count) return;
    if (!list.empty()) list += ",";
    list += std::string("{\"name\":\"") + name + "\",\"variablesReference\":" +
            std::to_string(open_node({what, f, nullptr, {}})) + ",\"namedVariables\":" + std::to_string(count) +
            (what == Node::Locals ? ",\"presentationHint\":\"locals\"" : "") + ",\"expensive\":false}";
  };
  add("Local", Node::Locals, f->func->nvars);
  add("Global", Node::Globals, bb_dbg_tables_.nglobals);
  add("Constants", Node::Consts, bb_dbg_tables_.nconsts);
  add("Types", Node::Types, bb_dbg_tables_.ntypes);
  respond(r, "{\"scopes\":[" + list + "]}");
}

const Node *node_of(const Request &r) {
  const int ref = r.args["variablesReference"].i(0);
  if (ref >= 1 && ref <= static_cast<int>(nodes.size())) return &nodes[static_cast<size_t>(ref) - 1];
  refuse(r, "No longer valid");
  return nullptr;
}

void variables(const Request &r) {
  const Node *found = node_of(r);
  if (!found) return;
  const Node n = *found;   // Kopie: describe haengt an nodes an
  const std::string &filter = r.args["filter"].str;
  std::string list;
  auto add = [&](const std::string &name, const std::string &rest) {
    if (!list.empty()) list += ",";
    list += "{\"name\":" + json_text(bb_utf8_(name)) + "," + rest + "}";
  };
  // Wer nicht blaettert, bekommt von einem Riesenfeld nur den Anfang
  const size_t from = static_cast<size_t>(std::max(r.args["start"].i(0), 0));
  const size_t count = r.args["count"].i(0) > 0 ? static_cast<size_t>(r.args["count"].i(0)) : 10000;
  if (!filter.empty() && (filter == "indexed") != is_indexed(n)) {
    // die andere Art gibt es hier nicht
  } else if (n.what == Node::Types) {
    for (size_t i = from; i < from + count && i < static_cast<size_t>(bb_dbg_tables_.ntypes); ++i) {
      const bb_dbg_struct_ *s = bb_dbg_tables_.types[i];
      const size_t k = alive(*s);
      add(s->name, "\"value\":\"" + std::to_string(k) + (k == 1 ? " object" : " objects") +
                   "\",\"variablesReference\":" + std::to_string(k ? open_node({Node::List, nullptr, s, {}}) : 0) +
                   ",\"indexedVariables\":" + std::to_string(k));
    }
  } else {
    each(n, from, from + count, [&](const std::string &name, const Value &v) {
      std::string rest = describe(v, "value");
      if (!v.expr.empty() && v.index.empty()) rest += ",\"evaluateName\":" + json_text(bb_utf8_(v.expr));
      if (v.fixed) rest += ",\"presentationHint\":{\"attributes\":[\"constant\",\"readOnly\"]}";
      add(name, rest);
      return true;
    });
  }
  respond(r, "{\"variables\":[" + list + "]}");
}

void set_variable(const Request &r) {
  const Node *found = node_of(r);
  if (!found) return;
  if (dbg().failed) { refuse(r, "The program ends with this error, nothing can be changed"); return; }
  const Node n = *found;
  const std::string want = lower(from_utf8(r.args["name"].str));
  std::string why = "No such variable";
  Value v;
  each(n, 0, SIZE_MAX, [&](const std::string &name, const Value &x) {
    if (lower(name) != want) return true;
    v = x;
    why = set_value(v, r.args["value"].str);
    return false;
  });
  if (!why.empty()) refuse(r, why);
  else              respond(r, "{" + describe(v, "value") + "}");
}

void evaluate(const Request &r) {
  const bb_dbg_frame_ *f = frame_of(r.args["frameId"]);
  if (!f) { refuse(r, "No such call"); return; }
  const std::string text = from_utf8(r.args["expression"].str);
  Expression e{text, f};
  Value v;
  if (e.whole(v)) respond(r, "{" + describe(v, "result") + "}");
  else            refuse(r, bb_utf8_(e.error));
}

void handle(const Request &r) {
  Debugger &d = dbg();
  const std::string &c = r.command;
  std::unique_lock<std::mutex> l(d.lock);
  const int depth = d.halted && bb_dbg_top_ ? bb_dbg_top_->depth : 0;

  // Antwort zuerst, dann laeuft das Programm: "stopped" kommt so nie vor ihr
  auto resume = [&](int limit) {
    // front (nicht im DAP): gleich nach der Antwort gibt die IDE den Fokus ab, dann
    // muss das Fenster schon hinter ihr stehen. Ohne Fenster antwortet niemand
    if (d.halted && !d.go && r.args["front"].t()) {
      d.front = true;
      d.wake.wait_for(l, std::chrono::milliseconds(200), [&d] { return !d.front || d.go; });
      d.front = false;
    }
    if (!d.halted || d.go) { refuse(r, "The program is running"); return; }
    run_until(d.failed ? -1 : limit, "step");
    respond(r, c == "continue" ? "{\"allThreadsContinued\":true}" : "");
    d.go = true;
    d.wake.notify_all();
  };

  if (c == "initialize") {
    if (r.args["linesStartAt1"].has())   d.line_base = r.args["linesStartAt1"].t(true) ? 1 : 0;
    if (r.args["columnsStartAt1"].has()) d.col_base = r.args["columnsStartAt1"].t(true) ? 1 : 0;
    respond(r, "{\"supportsConfigurationDoneRequest\":true,\"supportsTerminateRequest\":true,"
               "\"supportTerminateDebuggee\":true,\"supportsSetVariable\":true,"
               "\"supportsEvaluateForHovers\":true}");
    send_event("initialized");
  } else if (c == "launch" || c == "attach") {
    // Das Programm laeuft schon; stopOnEntry haelt vor der ersten Anweisung.
    // fullscreen: Graphics darf ins Vollbild, sonst bleibt die Sitzung im Fenster
    if (!d.configured) hooks.fullscreen = r.args["fullscreen"].t();
    if (r.args["stopOnEntry"].t() && !d.configured) run_until(INT_MAX, "entry");
    respond(r);
  } else if (c == "setBreakpoints") {
    set_breakpoints(r);
  } else if (c == "setExceptionBreakpoints") {
    respond(r);   // ein Laufzeitfehler haelt immer
  } else if (c == "configurationDone") {
    respond(r);
    d.configured = true;
    d.wake.notify_all();
  } else if (c == "threads") {
    respond(r, "{\"threads\":[{\"id\":1,\"name\":\"main program\"}]}");
  } else if (c == "stackTrace" || c == "scopes" || c == "variables" || c == "setVariable" || c == "evaluate") {
    if (!d.halted || d.go)       refuse(r, "The program is running");
    else if (c == "stackTrace")  stack_trace(r);
    else if (c == "scopes")      scopes(r);
    else if (c == "variables")   variables(r);
    else if (c == "setVariable") set_variable(r);
    else                         evaluate(r);
  } else if (c == "continue") {
    resume(-1);
  } else if (c == "next") {
    resume(depth);
  } else if (c == "stepIn") {
    resume(INT_MAX);
  } else if (c == "stepOut") {
    resume(depth - 1);
  } else if (c == "pause") {
    respond(r);
    if (!d.halted || d.go) run_until(INT_MAX, "pause", true);
  } else if (c == "terminate" || (c == "disconnect" && r.args["terminateDebuggee"].t())) {
    respond(r);
    d.quit = true;
    arm_all(true);
    d.go = d.configured = true;
    d.wake.notify_all();
    // Haengt das Programm in einer Eingabe oder einem langen Befehl, kommt es
    // an keiner Marke vorbei
    std::thread([] {
      std::this_thread::sleep_for(std::chrono::seconds(3));
      std::_Exit(0);
    }).detach();
  } else if (c == "disconnect") {
    respond(r);
    shutdown(d.sock, 2);
  } else {
    refuse(r, "Not supported: " + c);
  }
}

// ---- Verbindung (zweiter Thread) ----

// Liest eine Nachricht "Content-Length: n\r\n\r\n{...}"; false am Ende
bool read_message(std::string &in, std::string &body) {
  const socket_t s = dbg().sock;
  char buf[4096];
  for (;;) {
    const size_t head = in.find("\r\n\r\n");
    if (head != std::string::npos) {
      const size_t at = in.find("Content-Length:");
      if (at == std::string::npos || at > head) return false;
      const long n = std::strtol(in.c_str() + at + 15, nullptr, 10);
      if (n <= 0 || n > 16 * 1024 * 1024) return false;
      const size_t total = head + 4 + static_cast<size_t>(n);
      if (in.size() >= total) {
        body = in.substr(head + 4, static_cast<size_t>(n));
        in.erase(0, total);
        return true;
      }
    } else if (in.size() > 4096) {
      return false;   // kein DAP
    }
    const auto n = recv(s, buf, sizeof buf, 0);
    if (n <= 0) return false;
    in.append(buf, static_cast<size_t>(n));
  }
}

void serve() {
  Debugger &d = dbg();
  std::string in, body;
  while (read_message(in, body)) {
    bb_Json_ msg;
    if (!bb_json_parse_(body.data(), body.size(), msg)) break;
    if (msg["type"].str != "request") continue;
    handle({msg["seq"].i(0), msg["command"].str, msg["arguments"]});
  }
  // Verbindung zu Ende: das Programm laeuft ohne Debugger weiter
  {
    std::lock_guard<std::mutex> g(d.send_lock);
    close_socket(d.sock);
    d.sock = kNoSocket;
  }
  std::lock_guard<std::mutex> l(d.lock);
  d.connected = false;
  if (!d.quit) {
    d.depth_limit = -1;
    d.pausing = false;
    for (int i = 0; i < bb_dbg_tables_.nmarks; ++i) bb_dbg_stops_[i] = 0;
  }
  d.wake.notify_all();
}

// Am Programmende: die IDE erfaehrt es, bevor die Verbindung faellt
void at_exit() {
  send_event("terminated");
  Debugger &d = dbg();
  std::lock_guard<std::mutex> g(d.send_lock);
  if (d.sock != kNoSocket) shutdown(d.sock, 1);   // das Gesendete kommt noch an
}

// BLTZNXT_DEBUG=<port>:<token>, gesetzt von der IDE
void attach() {
  const char *env = std::getenv("BLTZNXT_DEBUG");
  if (!env || !*env) return;
  const std::string value = env;
  // Weg damit: ein mit ExecFile gestartetes Programm soll sie nicht erben
#ifdef _WIN32
  _putenv_s("BLTZNXT_DEBUG", "");
#else
  unsetenv("BLTZNXT_DEBUG");
#endif
  const size_t colon = value.find(':');
  const int port = std::atoi(value.c_str());
  if (colon == std::string::npos || port <= 0 || port > 65535) return;

  Debugger &d = dbg();
  d.sock = connect_local(port);
  if (d.sock == kNoSocket) return;
  // Vor der ersten DAP-Nachricht weist sich das Programm aus
  if (!send_all("BLTZNXT-DEBUG 1 " + value.substr(colon + 1) + "\r\n")) {
    close_socket(d.sock);
    d.sock = kNoSocket;
    return;
  }
  d.connected = true;
  hooks.tick = tick;
  std::atexit(at_exit);
  std::thread(serve).detach();
  // Haltepunkte setzen lassen, bevor die erste Anweisung laeuft
  std::unique_lock<std::mutex> l(d.lock);
  d.wake.wait(l, [&d] { return d.configured || !d.connected; });
}

} // namespace

void bb_dbg_hit_() {
  Debugger &d = dbg();
  if (d.quit) leave();
  const bb_dbg_frame_ &f = *bb_dbg_top_;
  if (bb_dbg_stops_[f.mark].load(std::memory_order_relaxed) & kBreak) halt("breakpoint");
  else if (f.depth <= d.depth_limit) halt(d.why);
}

void bb_dbg_start_() {
  bb_debugger_ = &hooks;
  attach();
}
