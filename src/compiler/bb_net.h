#ifndef BB_NET_H
#define BB_NET_H

// Mehrspieler: die 14 Net-Befehle von Blitz3D (StartNetGame ... NetMsgData)
// und die Spielsuche (FindNetGames und Verwandte).
//
// Blitz3D legte sie auf DirectPlay; das gibt es heute nur noch als
// abgeschaltetes Legacy-Feature. Hier steht ein eigenes Protokoll auf UDP,
// Konzept und Messungen am Original in NETWORK.md. Kurz:
//
// - Stern ueber den Host: jeder Client hat genau eine Verbindung, zum Host,
//   der Nachrichten weiterreicht. Faellt der Host weg, wird das aelteste
//   verbliebene Programm Host (Host-Migration), die anderen verbinden sich
//   neu mit ihm.
// - Je Verbindung ein zuverlaessiger Kanal (Sequenznummer, Bestaetigung,
//   Neusendung, Reihenfolge, Fenster von 256 Paketen) und ein
//   unzuverlaessiger. Grosse Nachrichten werden zerlegt.
// - Ein eigener Thread empfaengt, bestaetigt, sendet neu und haelt die
//   Verbindungen am Leben, auch wenn das Programm eine Weile nicht
//   RecvNetMsg aufruft. Alles Gemeinsame steht unter einem Mutex.
// - Spieler-IDs sind (Programmnummer << 16) | Zaehler: eindeutig ohne
//   Rueckfrage beim Host, nie 0 und nie -1.
//
// Einstellungen von aussen (gewinnen vor dem Code): Umgebungsvariablen
// BLTZNXT_NET_JOIN/SERVER/APP/PORT/LAN/UPNP/STUN, sonst die Datei <exe>.net neben der
// Exe. Nur fuer Tests: BLTZNXT_NET_BIND (Adresse der Sockets, 127.0.0.1 oder ::1 haelt
// die Firewall-Abfrage fern), BLTZNXT_NET_DROP (Prozent verworfener Pakete)
// und BLTZNXT_NET_FIREWALL (Firewall eines Routers nachgebaut, fuers Klopfen).

#include "bb_socket.h"
#include <algorithm>
#include <atomic>
#include <cctype>
#include <chrono>
#include <climits>
#include <cstdio>
#include <cstdlib>
#include <ctime>
#include <deque>
#include <fstream>
#include <map>
#include <mutex>
#include <random>
#include <set>
#include <thread>

#ifdef _WIN32
#include <winhttp.h>
#ifndef SIO_UDP_CONNRESET
#define SIO_UDP_CONNRESET _WSAIOW(IOC_VENDOR, 12)
#endif
#else
#include <dlfcn.h>   // libcurl zur Laufzeit (bb_net_http_curl_)
#include <fcntl.h>
#endif

// ============================================================
// Konstanten und Hilfen
// ============================================================

inline constexpr int    BB_NET_VERSION   = 3;   // 3: Adresslisten je Rechner (IPv6) in JOIN, WELCOME, MADD
inline constexpr int    BB_NET_PORT      = 2350;   // aus dem alten DirectPlay-Bereich
inline constexpr size_t BB_NET_FRAG      = 1100;   // Nutzdaten je Paket
inline constexpr size_t BB_NET_WINDOW    = 256;    // unbestaetigte Pakete je Verbindung
inline constexpr int    BB_NET_TIMEOUT   = 5000;   // ohne Lebenszeichen: weg
inline constexpr int    BB_NET_PING      = 250;
inline constexpr int    BB_NET_MIGRATE   = 8000;   // so lange dauert eine Host-Migration hoechstens

// Grenzen gegen fremde Pakete (samples/netchat/KONZEPT.md, C2): Ein Programm im
// Internet nimmt Pakete von jedem an; keines darf den Speicher volllaufen lassen.
inline constexpr size_t BB_NET_MAX_MSG      = 16u << 20;  // groesste Nachricht (SendNetMsg)
inline constexpr uint32_t BB_NET_RECV_AHEAD = 4096;       // so weit voraus nimmt der zuverlaessige Kanal Pakete an
inline constexpr size_t BB_NET_MAX_UNREL    = 32;         // halb empfangene unzuverlaessige Nachrichten je Verbindung
inline constexpr size_t BB_NET_MAX_MACHINES = 64;         // Programme je Spiel
inline constexpr size_t BB_NET_MAX_PLAYERS  = 4096;       // Spieler je Spiel
inline constexpr size_t BB_NET_MAX_OFFERS   = 256;        // gefundene Spiele je Suche
inline constexpr size_t BB_NET_MAX_NAME     = 1024;       // Laenge eines Spielernamens
inline constexpr size_t BB_NET_MAX_QUEUE    = 64u << 20;  // Bytes, die auf RecvNetMsg warten duerfen

// Paketarten
enum : int {
  BB_NK_DISCOVER = 1, BB_NK_OFFER, BB_NK_JOIN, BB_NK_WELCOME, BB_NK_REJECT,
  BB_NK_REL, BB_NK_UNREL, BB_NK_ACK, BB_NK_PING, BB_NK_PONG, BB_NK_BYE,
  BB_NK_RESUME, BB_NK_RESUMED, BB_NK_KNOCK   // KNOCK: der Host oeffnet seine Firewall, der Empfaenger verwirft es
};
// Sitzungsnachrichten im zuverlaessigen oder unzuverlaessigen Kanal
enum : int { BB_NS_MSG = 1, BB_NS_PADD, BB_NS_PDEL, BB_NS_MADD, BB_NS_MDEL };
// Gruende fuer REJECT
enum : int { BB_NR_PROTOCOL = 1, BB_NR_APP, BB_NR_NAME, BB_NR_CLOSED, BB_NR_FULL };

inline int64_t bb_net_now_() {
  return std::chrono::duration_cast<std::chrono::milliseconds>(
             std::chrono::steady_clock::now().time_since_epoch()).count();
}
inline void bb_net_sleep_(int ms) { std::this_thread::sleep_for(std::chrono::milliseconds(ms)); }

inline std::string bb_net_lower_(std::string s) {
  for (auto& c : s) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
  return s;
}
inline std::string bb_net_trim_(const std::string& s) {
  size_t a = s.find_first_not_of(" \t\r\n"), b = s.find_last_not_of(" \t\r\n");
  return a == std::string::npos ? std::string() : s.substr(a, b - a + 1);
}

struct bb_NetW_ {
  std::string b;
  void u8(int v) { b.push_back(static_cast<char>(v & 255)); }
  void u16(int v) { u8(v); u8(v >> 8); }
  void u32(uint32_t v) { for (int i = 0; i < 4; ++i) u8(static_cast<int>(v >> (8 * i))); }
  void i32(int v) { u32(static_cast<uint32_t>(v)); }
  void str(const std::string& s) { u32(static_cast<uint32_t>(s.size())); b += s; }
};

struct bb_NetR_ {
  const std::string& b;
  size_t p;
  bool ok = true;
  explicit bb_NetR_(const std::string& s, size_t start = 0) : b(s), p(start) {}
  int u8() {
    if (p >= b.size()) { ok = false; return 0; }
    return static_cast<unsigned char>(b[p++]);
  }
  int u16() { int a = u8(); return a | (u8() << 8); }
  uint32_t u32() {
    uint32_t v = 0;
    for (int i = 0; i < 4; ++i) v |= static_cast<uint32_t>(u8()) << (8 * i);
    return v;
  }
  int i32() { return static_cast<int>(u32()); }
  std::string str() {
    const uint32_t n = u32();
    if (!ok || n > b.size() - p) { ok = false; return std::string(); }
    std::string s = b.substr(p, n);
    p += n;
    return s;
  }
  std::string rest() {
    std::string s = p < b.size() ? b.substr(p) : std::string();
    p = b.size();
    return s;
  }
};

// Kopf jedes Pakets: "BNX", Protokollversion, Paketart
inline bb_NetW_ bb_net_pkt_(int kind) {
  bb_NetW_ w;
  w.b = "BNX";
  w.u8(BB_NET_VERSION);
  w.u8(kind);
  return w;
}

// ============================================================
// Adressen: IPv4 oder IPv6 (NETWORK.md, Abschnitt "IPv6")
// ============================================================

// Eine Socket-Adresse mit Port. IPv4 bleibt ein eigener Fall, keine
// IPv4-in-IPv6-Adressen. fam 0 = leer (etwa der eigene Eintrag des Hosts in
// der Rechnerliste).
struct bb_NetAddr_ {
  int fam = 0;                 // 0, 4 oder 6
  unsigned char ip[16] = {};   // Netzreihenfolge; IPv4 in den ersten 4 Byte
  int port = 0;
  uint32_t scope = 0;          // Zone einer IPv6-Adresse im LAN (fe80::...%n), nur auf diesem Rechner gueltig
};

inline int bb_net_ip_len_(int fam) { return fam == 6 ? 16 : fam == 4 ? 4 : 0; }

inline bool bb_net_same_addr_(const bb_NetAddr_& a, const bb_NetAddr_& b) {
  return a.fam == b.fam && a.port == b.port && std::memcmp(a.ip, b.ip, bb_net_ip_len_(a.fam)) == 0;
}

inline bb_NetAddr_ bb_net_addr4_(uint32_t ip_host_order, int port) {
  bb_NetAddr_ a;
  a.fam = 4;
  a.port = port;
  for (int i = 0; i < 4; ++i) a.ip[i] = static_cast<unsigned char>(ip_host_order >> (24 - 8 * i));
  return a;
}

inline bb_NetAddr_ bb_net_from_sa_(const sockaddr_storage& ss) {
  bb_NetAddr_ a;
  if (ss.ss_family == AF_INET) {
    const auto& s4 = reinterpret_cast<const sockaddr_in&>(ss);
    a.fam = 4;
    std::memcpy(a.ip, &s4.sin_addr, 4);
    a.port = ntohs(s4.sin_port);
  } else if (ss.ss_family == AF_INET6) {
    const auto& s6 = reinterpret_cast<const sockaddr_in6&>(ss);
    a.fam = 6;
    std::memcpy(a.ip, &s6.sin6_addr, 16);
    a.port = ntohs(s6.sin6_port);
    a.scope = s6.sin6_scope_id;
  }
  return a;
}

// Socket-Adresse fuer sendto/bind/connect; 0 bei einer leeren Adresse.
inline socklen_t bb_net_to_sa_(const bb_NetAddr_& a, sockaddr_storage& ss) {
  std::memset(&ss, 0, sizeof(ss));
  if (a.fam == 4) {
    auto& s4 = reinterpret_cast<sockaddr_in&>(ss);
    s4.sin_family = AF_INET;
    std::memcpy(&s4.sin_addr, a.ip, 4);
    s4.sin_port = htons(static_cast<uint16_t>(a.port));
    return sizeof(sockaddr_in);
  }
  if (a.fam == 6) {
    auto& s6 = reinterpret_cast<sockaddr_in6&>(ss);
    s6.sin6_family = AF_INET6;
    std::memcpy(&s6.sin6_addr, a.ip, 16);
    s6.sin6_port = htons(static_cast<uint16_t>(a.port));
    s6.sin6_scope_id = a.scope;
    return sizeof(sockaddr_in6);
  }
  return 0;
}

// Nur die Adresse, IPv6 ohne Klammern: "1.2.3.4", "2a03:ed00::1".
inline std::string bb_net_ip_text_(const bb_NetAddr_& a) {
  char b[64] = {};
  if (a.fam == 4) inet_ntop(AF_INET, const_cast<unsigned char*>(a.ip), b, sizeof(b));
  else if (a.fam == 6) inet_ntop(AF_INET6, const_cast<unsigned char*>(a.ip), b, sizeof(b));
  return b;
}

// Adresse mit Port: "1.2.3.4:2350", "[2a03:ed00::1]:2350".
inline std::string bb_net_addr_text_(const bb_NetAddr_& a) {
  const std::string ip = bb_net_ip_text_(a);
  return (a.fam == 6 ? "[" + ip + "]" : ip) + ":" + std::to_string(a.port);
}

// Eine IP-Adresse als Text (ohne Port, IPv6 auch in Klammern); kein Rechnername.
inline bool bb_net_parse_ip_(std::string s, bb_NetAddr_& out) {
  if (s.size() >= 2 && s.front() == '[' && s.back() == ']') s = s.substr(1, s.size() - 2);
  bb_NetAddr_ a;
  if (inet_pton(AF_INET, s.c_str(), a.ip) == 1) a.fam = 4;
  else if (inet_pton(AF_INET6, s.c_str(), a.ip) == 1) a.fam = 6;
  else return false;
  a.port = out.port;
  out = a;
  return true;
}

inline bool bb_net_loopback_(const bb_NetAddr_& a) {
  if (a.fam == 4) return a.ip[0] == 127;
  if (a.fam == 6) {
    static const unsigned char lo[16] = {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1};
    return std::memcmp(a.ip, lo, 16) == 0;
  }
  return false;
}

// Im Protokoll: Familie (0, 4, 6), 0/4/16 Byte Adresse, Port.
inline void bb_net_put_addr_(bb_NetW_& w, const bb_NetAddr_& a) {
  w.u8(a.fam);
  w.b.append(reinterpret_cast<const char*>(a.ip), bb_net_ip_len_(a.fam));
  w.u16(a.port);
}
inline bb_NetAddr_ bb_net_get_addr_(bb_NetR_& r) {
  bb_NetAddr_ a;
  a.fam = r.u8();
  if (a.fam != 0 && a.fam != 4 && a.fam != 6) { r.ok = false; return bb_NetAddr_(); }
  for (int i = 0; i < bb_net_ip_len_(a.fam); ++i) a.ip[i] = static_cast<unsigned char>(r.u8());
  a.port = r.u16();
  return r.ok ? a : bb_NetAddr_();
}

// Adressliste eines Rechners (NETWORK.md, IPv6 Punkt 3): Anzahl, dann die
// Adressen. Mehr als BB_NET_ADDRS nimmt niemand an.
inline constexpr size_t BB_NET_ADDRS = 6;
using bb_NetAddrs_ = std::vector<bb_NetAddr_>;

inline void bb_net_put_addrs_(bb_NetW_& w, const bb_NetAddrs_& l) {
  const size_t n = std::min(l.size(), BB_NET_ADDRS);
  w.u8(static_cast<int>(n));
  for (size_t i = 0; i < n; ++i) bb_net_put_addr_(w, l[i]);
}
inline bb_NetAddrs_ bb_net_get_addrs_(bb_NetR_& r) {
  bb_NetAddrs_ l;
  const int n = r.u8();
  for (int i = 0; i < n && r.ok; ++i) {
    const bb_NetAddr_ a = bb_net_get_addr_(r);
    if (a.fam && a.port && l.size() < BB_NET_ADDRS) l.push_back(a);
  }
  return r.ok ? l : bb_NetAddrs_();
}

// first vorn, dann die Adressen aus more, ohne Doppelte und leere.
inline bb_NetAddrs_ bb_net_merge_addrs_(const bb_NetAddr_& first, const bb_NetAddrs_& more) {
  bb_NetAddrs_ l;
  auto add = [&](const bb_NetAddr_& a) {
    if (!a.fam || !a.port || l.size() >= BB_NET_ADDRS) return;
    for (auto& x : l)
      if (bb_net_same_addr_(x, a)) return;
    l.push_back(a);
  };
  add(first);
  for (auto& a : more) add(a);
  return l;
}

// Globale IPv6-Adresse (2000::/3), die ein anderer Anschluss erreichen kann.
inline bool bb_net_global6_(const bb_NetAddr_& a) { return a.fam == 6 && (a.ip[0] & 0xE0) == 0x20; }

// ============================================================
// Diagnose-Log (samples/netchat/KONZEPT.md, Paket C1)
// ============================================================
//
// Einstellung log = datei (BLTZNXT_NET_LOG) oder NetGameLog: Ereignisse des
// Netzcodes mit der Zeit seit dem Oeffnen, eine Zeile je Ereignis, englisch.
// Der Bericht soll oeffentlich stehen koennen: nie Adressen oder Ports
// fremder Rechner, keine Spieler- oder Spielnamen, keine Nachrichten.
// Adressen erscheinen nur als Klasse (bb_net_class_).

struct bb_NetLog_ {
  std::mutex m;
  FILE* f = nullptr;
  int64_t t0 = 0;
};
inline bb_NetLog_ bb_netlog_;

inline bool bb_net_logging_() { return bb_netlog_.f != nullptr; }

inline void bb_net_log_(const std::string& line) {
  auto& L = bb_netlog_;
  std::lock_guard<std::mutex> g(L.m);
  if (!L.f) return;
  const double t = static_cast<double>(bb_net_now_() - L.t0) / 1000.0;
  std::fprintf(L.f, "[%9.3f] %s\n", t, line.c_str());
  std::fflush(L.f);
}

// Sekunden mit einer Nachkommastelle: "3.1 s"
inline std::string bb_net_secs_(int64_t ms) {
  char b[32];
  std::snprintf(b, sizeof(b), "%.1f s", static_cast<double>(ms) / 1000.0);
  return b;
}

inline const char* bb_net_fam_name_(int fam) { return fam == 6 ? "IPv6" : fam == 4 ? "IPv4" : "none"; }

// Art einer Adresse, ohne die Adresse selbst
inline std::string bb_net_class_(const bb_NetAddr_& a) {
  const unsigned char* p = a.ip;
  if (a.fam == 4) {
    if (!p[0] && !p[1] && !p[2] && !p[3]) return "IPv4 none";
    if (p[0] == 127) return "IPv4 loopback";
    if (p[0] == 10 || (p[0] == 172 && (p[1] & 0xF0) == 16) || (p[0] == 192 && p[1] == 168)) return "IPv4 private";
    if (p[0] == 100 && (p[1] & 0xC0) == 64) return "IPv4 carrier-grade NAT";
    if (p[0] == 169 && p[1] == 254) return "IPv4 link-local";
    return "IPv4 public";
  }
  if (a.fam == 6) {
    if (bb_net_loopback_(a)) return "IPv6 loopback";
    if (p[0] == 0xFE && (p[1] & 0xC0) == 0x80) return "IPv6 link-local";
    if ((p[0] & 0xFE) == 0xFC) return "IPv6 unique local";
    if (bb_net_global6_(a)) return "IPv6 global";
    return "IPv6 other";
  }
  return "none";
}

// Windows-Version fuer den Kopf des Logs
inline std::string bb_net_os_text_() {
#ifdef _WIN32
  using RtlGetVersionFn = LONG(WINAPI*)(OSVERSIONINFOW*);
  if (HMODULE nt = GetModuleHandleA("ntdll.dll"))
    if (auto fn = reinterpret_cast<RtlGetVersionFn>(reinterpret_cast<void*>(GetProcAddress(nt, "RtlGetVersion")))) {
      OSVERSIONINFOW v{};
      v.dwOSVersionInfoSize = sizeof(v);
      if (fn(&v) == 0)
        return "Windows " + std::to_string(v.dwMajorVersion) + "." + std::to_string(v.dwMinorVersion) + "." +
               std::to_string(v.dwBuildNumber);
    }
  return "Windows";
#else
  return "Linux";
#endif
}

// ============================================================
// Zustand
// ============================================================

struct bb_NetOut_ { std::string pkt; int64_t sent = 0; int rto = 0; int tries = 0; };
struct bb_NetUnrelAsm_ { std::vector<std::string> parts; int got = 0; int64_t start = 0; };

struct bb_NetPeer_ {
  bb_NetAddr_ addr;
  bb_socket_t sock = BB_INVALID_SOCKET;
  int machine = 0;
  // zuverlaessig, senden
  uint32_t nextSeq = 1;
  std::map<uint32_t, bb_NetOut_> unacked;
  std::deque<std::string> waiting;        // Teilstuecke (Flags + Daten), warten aufs Fenster
  // zuverlaessig, empfangen
  uint32_t recvNext = 1;
  std::map<uint32_t, std::string> recvBuf;
  std::vector<uint32_t> acks;
  std::string reasm;
  bool reasmSkip = false;                 // die Nachricht wurde zu gross: Rest bis zur Endmarke verwerfen
  // unzuverlaessig
  uint32_t unrelId = 0;
  std::map<uint32_t, bb_NetUnrelAsm_> unrel;
  int64_t lastRecv = 0, lastPing = 0;
  double srtt = 100;
};

struct bb_NetMachine_ { bb_NetAddrs_ addrs; int order = 0; };   // addrs: wie die anderen ihn erreichen
struct bb_NetPlayer_  { std::string name; int machine = 0; };
struct bb_NetMsg_     { int type = 0, from = 0, to = 0; std::string data; };
struct bb_NetOffer_ {
  std::string name;
  bb_NetAddr_ addr;            // die bevorzugte Adresse (NetGameIP$)
  bb_NetAddrs_ addrs;          // alle Adressen des Spiels, die bevorzugte vorn; JoinNetGame fragt alle
  int players = 0, lan = 0;
  uint32_t token = 0;
  bb_NetAddr_ map4;            // Abbildung des Spielports hinter dem NAT des Hosts (Feld 7, STUN), fam 0 = keine
};

// Ein STUN-Server und der Stand der Anfrage an ihn (Abschnitt "STUN" unten).
// tries > 0: eine Anfrage ist unterwegs.
struct bb_NetStunSrv_ {
  bb_NetAddr_ addr;            // fam 0: der Name liess sich nicht aufloesen
  std::string pkt, tx;         // Anfrage und ihre Transaktionskennung
  int tries = 0;
  int64_t sent = 0;
  bool answered = false;       // erste Messung: hat geantwortet
  bb_NetAddr_ mapped;          // Abbildung, die er gesehen hat
};

struct bb_NetState_ {
  std::mutex m;
  bool inited = false;
  std::atomic<bool> quit{false}, threadDone{false};
  // Je Familie ein Socket: [0] IPv4, [1] IPv6. Ein Dual-Mode-Socket waere
  // kuerzer, aber Broadcast ueber ihn ist unsicher (NETWORK.md, IPv6 Punkt 2).
  bb_socket_t sockC[2] = {BB_INVALID_SOCKET, BB_INVALID_SOCKET};   // Client-Verkehr und Suche, freier Port
  bb_socket_t sockH[2] = {BB_INVALID_SOCKET, BB_INVALID_SOCKET};   // Spielport, solange gehostet wird

  // Einstellungen: von aussen (ext*) vor dem Code (code*)
  std::string extApp, codeApp, extServer, codeServer, extJoin;
  bool extAppSet = false, extServerSet = false;
  int extPort = 0, codePort = 0;
  int lan = 1, drop = 0;
  // Testschalter BLTZNXT_NET_FIREWALL: verwirft UDP von Adressen, an die dieses
  // Programm noch nichts geschickt hat - wie die Firewall eines Routers ohne NAT.
  int firewall = 0;
  std::mutex fwM;
  std::set<std::string> contacted;
  bb_NetAddr_ bind[2];                     // BIND je Familie; keine gesetzt: beide Familien, jede Adresse

  // Sitzung
  std::atomic<bool> started{false};
  bool isHost = false, lost = false;
  int myMachine = 0, hostMachine = 0, nextMachine = 2, nextOrder = 1, localCounter = 0;
  uint32_t token = 0;
  std::string gameName;
  std::map<int, bb_NetPeer_> peers;
  std::map<int, bb_NetMachine_> machines;
  std::map<int, bb_NetPlayer_> players;
  // Namen gegangener Spieler, bis das Programm ihre 101 gelesen und die naechste
  // Nachricht geholt hat (BUG-240): die 100, Nachrichten und die 101 selbst
  // liegen oft noch in der Schlange, wenn der Spieler schon weg ist
  std::map<int, std::string> goneNames;
  std::deque<bb_NetMsg_> queue;
  size_t queueBytes = 0;                   // Nutzdaten in queue
  bool queueWarned = false;
  bb_NetMsg_ cur;
  std::vector<std::string> pendingOut;     // zuverlaessige Nachrichten waehrend einer Migration

  // Beitritt (Client) und doppelte JOINs (Host)
  bool joining = false;
  bb_NetAddrs_ joinAddrs;                  // JOIN geht an alle zugleich, die erste Antwort gewinnt
  uint32_t joinNonce = 0;
  bb_NetAddrs_ joinOwn;                    // eigene Adressen, im JOIN an den Host
  int joinKnock = 0;                       // Klopfen: 0 keins, 1 laeuft, 2 angenommen, -1 abgelehnt
  int joinReject = 0;                      // Grund einer Ablehnung (BB_NR_*), fuers Log
  int64_t migrateBegin = 0;                // Beginn der Migration, fuers Log
  int64_t joinKnockAt = 0;                 // wann der Listen-Server es angenommen hat
  // Hole Punching ueber IPv4 (NETWORK.md, "IPv4 durch NAT", Paket S3): eigene
  // Abbildung per STUN vom Client-Socket, dann Klopfen mit ihr
  int joinPunch = 0;                       // 0 keins, 1 laeuft, 2 Klopfen angenommen, -1 gescheitert
  int64_t joinPunchAt = 0;
  bool joinStunOn = false;                 // joinStun ist der Server, den der Client fragt
  bb_NetStunSrv_ joinStun;
  bb_NetAddr_ joinMap;                     // eigene Abbildung, fam 0 = noch keine
  std::string joinName;
  int joinResult = 0;                      // 0 laeuft, 1 beigetreten, -1 abgelehnt
  std::string joinReason;
  int64_t joinLast = 0;
  std::map<uint32_t, int> joinNonces;

  // Host-Migration
  bool migrating = false;
  int candidate = 0;
  int64_t migrateStart = 0, migrateLast = 0, resumeDeadline = 0;

  // Suche
  bool collecting = false;
  int64_t discLast = 0;
  std::vector<bb_NetOffer_> offers, list;

  // Listen-Server
  std::atomic<int> regGen{0};
  std::atomic<int> serverStatus{-1};       // HTTP-Status der letzten Liste (NetGameServerStatus), -1 nie gefragt
  std::string extLog;                      // log = datei von aussen
  bool envLogged = false;                  // Rechner und Sockets schon ins Log geschrieben
  std::string regKey, regUrl;

  // UPnP: Schalter (ext -1 = nicht gesetzt), feste Geraetebeschreibung statt
  // der Suche, Stand und was DeletePortMapping braucht
  int extUpnp = -1, codeUpnp = 1;
  std::string upnpUrl;
  std::atomic<int> upnpGen{0};
  int upnpState = 0;                       // 1 weitergeleitet, 0 nicht, -1 Antwort steht aus
  std::string upnpCtl, upnpSvc;
  int upnpPort = 0;

  // STUN (NETWORK.md, "IPv4 durch NAT"): Server von aussen vor dem Code,
  // Messung und Wachhalten der Abbildung des IPv4-Spielports
  // Vorgabe: oeffentliche Server zweier Betreiber (Entscheidung 1, 2026-11-24)
  std::string extStun, codeStun = "stun.l.google.com:19302,stun.cloudflare.com:3478";
  bool extStunSet = false;
  std::atomic<int> stunGen{0};
  std::vector<bb_NetStunSrv_> stunSrv;
  int stunPhase = 0;                       // 0 aus, 1 erste Messung, 2 wach halten
  int stunKeep = -1;                       // Server fuers Wachhalten
  int64_t stunNext = 0;                    // naechstes Wachhalten
  bool stunKeepWarned = false;
  bb_NetAddr_ stunMap;                     // Abbildung des IPv4-Spielports, fam 0 = unbekannt

  std::mt19937 rng{std::random_device{}()};
};

inline bb_NetState_ bb_net_;

// Log oeffnen (neu anlegen); ein leerer Pfad schliesst es.
inline void bb_net_log_open_(const std::string& path) {
  auto& L = bb_netlog_;
  {
    std::lock_guard<std::mutex> g(L.m);
    if (L.f) { std::fclose(L.f); L.f = nullptr; }
    if (path.empty()) return;
    L.f = std::fopen(path.c_str(), "w");
    if (!L.f) {
      std::cerr << "Net log: cannot write '" << path << "'\n";
      return;
    }
    L.t0 = bb_net_now_();
  }
  bb_net_.envLogged = false;
  char day[16] = {};
  const std::time_t now = std::time(nullptr);
  if (const std::tm* tm = std::localtime(&now)) std::strftime(day, sizeof(day), "%Y-%m-%d", tm);
  bb_net_log_("BLTZNXT network log, protocol " + std::to_string(BB_NET_VERSION) + ", " + bb_net_os_text_() +
              ", " + day);
}

// ============================================================
// Einstellungen
// ============================================================

inline std::string bb_net_app_() {
  return bb_net_lower_(bb_net_.extAppSet ? bb_net_.extApp : bb_net_.codeApp);
}
inline int bb_net_port_() {
  return bb_net_.extPort ? bb_net_.extPort : (bb_net_.codePort ? bb_net_.codePort : BB_NET_PORT);
}
inline std::string bb_net_server_() {
  return bb_net_.extServerSet ? bb_net_.extServer : bb_net_.codeServer;
}

inline void bb_net_setting_(const std::string& key, const std::string& val, const char* where) {
  auto& S = bb_net_;
  const std::string k = bb_net_lower_(key);
  if (k == "join") S.extJoin = val;
  else if (k == "server") { S.extServer = val; S.extServerSet = true; }
  else if (k == "app") { S.extApp = val; S.extAppSet = true; }
  else if (k == "port") S.extPort = std::atoi(val.c_str());
  else if (k == "lan") S.lan = std::atoi(val.c_str()) != 0;
  else if (k == "bind") {
    // eine Adresse je Familie, durch Komma getrennt: "127.0.0.1,::1"
    size_t a0 = 0;
    for (;;) {
      const size_t comma = val.find(',', a0);
      const std::string one = bb_net_trim_(val.substr(a0, comma == std::string::npos ? std::string::npos : comma - a0));
      bb_NetAddr_ a;
      if (bb_net_parse_ip_(one, a)) S.bind[a.fam == 6 ? 1 : 0] = a;
      else std::cerr << "Net settings: '" << one << "' is no IP address (bind, " << where << ")\n";
      if (comma == std::string::npos) break;
      a0 = comma + 1;
    }
  }
  else if (k == "log") S.extLog = val;
  else if (k == "stun") { S.extStun = val; S.extStunSet = true; }   // host:port[,host:port] oder 0
  else if (k == "firewall") S.firewall = std::atoi(val.c_str()) != 0;
  else if (k == "drop") S.drop = std::max(0, std::min(100, std::atoi(val.c_str())));
  else if (k == "upnp") {
    // 0 aus, 1 an, oder die URL der Geraetebeschreibung (Tests, Router, die die Suche nicht beantworten)
    if (val.compare(0, 7, "http://") == 0) { S.upnpUrl = val; S.extUpnp = 1; }
    else S.extUpnp = std::atoi(val.c_str()) != 0;
  }
  else std::cerr << "Net settings: unknown key '" << key << "' in " << where << "\n";
}

inline void bb_net_read_settings_() {
  std::string exe;
#ifdef _WIN32
  char buff[MAX_PATH + 1];
  const DWORD n = GetModuleFileNameA(nullptr, buff, MAX_PATH);
  exe.assign(buff, n);
#else
  if (bb_argc_ > 0) exe = bb_argv_[0];
#endif
  const size_t dot = exe.find_last_of('.'), sep = exe.find_last_of("\\/");
  const std::string base = (dot != std::string::npos && (sep == std::string::npos || dot > sep))
                               ? exe.substr(0, dot) : exe;
  std::ifstream f(base + ".net");
  std::string line;
  while (f && std::getline(f, line)) {
    const size_t c = line.find(" ;");
    if (c != std::string::npos) line = line.substr(0, c);
    line = bb_net_trim_(line);
    if (line.empty() || line[0] == ';' || line[0] == '#') continue;
    const size_t eq = line.find('=');
    if (eq == std::string::npos) {
      std::cerr << "Net settings: line without '=' in " << base << ".net: " << line << "\n";
      continue;
    }
    bb_net_setting_(bb_net_trim_(line.substr(0, eq)), bb_net_trim_(line.substr(eq + 1)), (base + ".net").c_str());
  }
  // Umgebungsvariablen gewinnen vor der Datei
  static const char* keys[] = {"JOIN", "SERVER", "APP", "PORT", "LAN", "BIND", "DROP", "UPNP", "FIREWALL", "LOG", "STUN"};
  for (const char* k : keys) {
    const std::string name = std::string("BLTZNXT_NET_") + k;
    if (const char* v = std::getenv(name.c_str())) bb_net_setting_(k, v, name.c_str());
  }
  if (!bb_net_.extLog.empty()) bb_net_log_open_(bb_net_.extLog);
}

// ============================================================
// Sockets
// ============================================================

inline int bb_net_fi_(int fam) { return fam == 6 ? 1 : 0; }   // Index in sockC/sockH/bind

// Ist BIND gesetzt, gibt es nur Sockets der Familien, die es nennt.
inline bool bb_net_bound_() { return bb_net_.bind[0].fam || bb_net_.bind[1].fam; }
inline bool bb_net_family_on_(int fam) { return !bb_net_bound_() || bb_net_.bind[bb_net_fi_(fam)].fam; }

// Ein UDP-Socket der Familie fam (4 oder 6), an die BIND-Adresse dieser
// Familie oder an jede Adresse.
inline bb_socket_t bb_net_open_socket_(int fam, int port) {
  if (!bb_net_family_on_(fam)) return BB_INVALID_SOCKET;
  const bb_NetAddr_& b = bb_net_.bind[bb_net_fi_(fam)];
  bb_socket_t s = socket(fam == 6 ? AF_INET6 : AF_INET, SOCK_DGRAM, IPPROTO_UDP);
  if (s == BB_INVALID_SOCKET) return s;
  int one = 1, big = 4 << 20;
  if (fam == 4) setsockopt(s, SOL_SOCKET, SO_BROADCAST, reinterpret_cast<const char*>(&one), sizeof(one));
  else setsockopt(s, IPPROTO_IPV6, IPV6_V6ONLY, reinterpret_cast<const char*>(&one), sizeof(one));
  setsockopt(s, SOL_SOCKET, SO_RCVBUF, reinterpret_cast<const char*>(&big), sizeof(big));
  setsockopt(s, SOL_SOCKET, SO_SNDBUF, reinterpret_cast<const char*>(&big), sizeof(big));
#ifdef _WIN32
  setsockopt(s, SOL_SOCKET, SO_EXCLUSIVEADDRUSE, reinterpret_cast<const char*>(&one), sizeof(one));
#endif
  bb_NetAddr_ a;
  if (b.fam == fam) a = b;
  a.fam = fam;
  a.port = port;
  sockaddr_storage ss;
  const socklen_t n = bb_net_to_sa_(a, ss);
  if (bind(s, reinterpret_cast<sockaddr*>(&ss), n) != 0) {
    closesocket(s);
    return BB_INVALID_SOCKET;
  }
#ifdef _WIN32
  u_long nb = 1;
  ioctlsocket(s, FIONBIO, &nb);
  // Ein ICMP "Port unreachable" soll das naechste recvfrom nicht scheitern lassen.
  BOOL off = FALSE;
  DWORD ret = 0;
  WSAIoctl(s, SIO_UDP_CONNRESET, &off, sizeof(off), nullptr, 0, &ret, nullptr, nullptr);
#else
  fcntl(s, F_SETFL, fcntl(s, F_GETFL, 0) | O_NONBLOCK);
#endif
  return s;
}

inline int bb_net_sock_port_(bb_socket_t s) {
  if (s == BB_INVALID_SOCKET) return 0;
  sockaddr_storage ss{};
  socklen_t n = sizeof(ss);
  if (getsockname(s, reinterpret_cast<sockaddr*>(&ss), &n) != 0) return 0;
  return bb_net_from_sa_(ss).port;
}

// Port eines Socket-Paars (beide Familien haben denselben, sonst der erste offene).
inline int bb_net_pair_port_(const bb_socket_t (&socks)[2]) {
  return socks[0] != BB_INVALID_SOCKET ? bb_net_sock_port_(socks[0]) : bb_net_sock_port_(socks[1]);
}

inline void bb_net_close_pair_(bb_socket_t (&socks)[2]) {
  for (auto& s : socks)
    if (s != BB_INVALID_SOCKET) { closesocket(s); s = BB_INVALID_SOCKET; }
}

// Spielport in beiden Familien oeffnen. Scheitert die Hauptfamilie (IPv4,
// bei BIND nur auf IPv6 diese), ist der Port belegt; fehlt nur IPv6 (im
// System aus), geht es ohne Meldung mit IPv4 weiter.
inline bool bb_net_open_host_(int port) {
  auto& S = bb_net_;
  for (int i = 0; i < 2; ++i)
    if (S.sockH[i] == BB_INVALID_SOCKET) S.sockH[i] = bb_net_open_socket_(i ? 6 : 4, port);
  if (S.sockH[bb_net_family_on_(4) ? 0 : 1] == BB_INVALID_SOCKET) {
    bb_net_close_pair_(S.sockH);
    return false;
  }
  return true;
}

// Die Adresse, die das System fuer ausgehende Pakete der Familie fam waehlt.
// connect auf UDP schickt nichts, es fragt nur die Route ab; die Ziele sind
// Dokumentationsadressen (RFC 5737, RFC 3849). Unter IPv6 sind das die
// wechselnden ("temporaeren") Adressen von Windows (NETWORK.md, Punkt 9).
inline bb_NetAddr_ bb_net_outgoing_ip_(int fam) {
  bb_NetAddr_ to, me;
  if (!bb_net_parse_ip_(fam == 6 ? "2001:db8::1" : "192.0.2.1", to)) return me;
  to.port = 9;
  bb_socket_t s = socket(fam == 6 ? AF_INET6 : AF_INET, SOCK_DGRAM, IPPROTO_UDP);
  if (s == BB_INVALID_SOCKET) return me;
  sockaddr_storage ss, got{};
  const socklen_t n = bb_net_to_sa_(to, ss);
  socklen_t gn = sizeof(got);
  if (connect(s, reinterpret_cast<sockaddr*>(&ss), n) == 0 &&
      getsockname(s, reinterpret_cast<sockaddr*>(&got), &gn) == 0)
    me = bb_net_from_sa_(got);
  closesocket(s);
  return me;
}

// Die Adressen, unter denen dieser Rechner seinen Client-Socket erreichbar
// glaubt; beim Beitritt an den Host. Je Familie mit offenem Socket: die
// BIND-Adresse, sonst die Adresse fuer ausgehende Pakete (unter IPv6 nur
// eine globale). Der Host stellt die Absenderadresse, wie er sie sieht, davor.
inline bb_NetAddrs_ bb_net_own_addrs_() {
  auto& S = bb_net_;
  bb_NetAddrs_ l;
  for (int fam : {4, 6}) {
    const bb_socket_t s = S.sockC[bb_net_fi_(fam)];
    if (s == BB_INVALID_SOCKET) continue;
    const bb_NetAddr_& b = S.bind[bb_net_fi_(fam)];
    const bool fixed = b.fam && std::any_of(b.ip, b.ip + 16, [](unsigned char c) { return c != 0; });
    bb_NetAddr_ a = fixed ? b : bb_net_outgoing_ip_(fam);
    if (!a.fam || (fam == 6 && !fixed && !bb_net_global6_(a))) continue;
    a.port = bb_net_sock_port_(s);
    a.scope = 0;
    l.push_back(a);
  }
  return l;
}

inline bool bb_net_have_client_() {
  return bb_net_.sockC[0] != BB_INVALID_SOCKET || bb_net_.sockC[1] != BB_INVALID_SOCKET;
}

// Der Client-Socket, ueber den eine Adresse erreichbar ist.
inline bb_socket_t bb_net_sock_for_(const bb_NetAddr_& a) {
  return a.fam ? bb_net_.sockC[bb_net_fi_(a.fam)] : BB_INVALID_SOCKET;
}

// Schluessel einer Adresse fuer die nachgebaute Firewall
inline std::string bb_net_fw_key_(const bb_NetAddr_& a) {
  return std::string(1, static_cast<char>(a.fam)) + std::string(reinterpret_cast<const char*>(a.ip), 16) +
         std::to_string(a.port);
}

// Testschalter BLTZNXT_NET_FIREWALL: durchlassen, was von einer Adresse
// kommt, an die dieses Programm schon etwas geschickt hat.
inline bool bb_net_fw_allows_(const bb_NetAddr_& from) {
  if (!bb_net_.firewall) return true;
  std::lock_guard<std::mutex> g(bb_net_.fwM);
  return bb_net_.contacted.count(bb_net_fw_key_(from)) != 0;
}

inline void bb_net_sendto_(bb_socket_t s, const bb_NetAddr_& a, const std::string& d) {
  if (s == BB_INVALID_SOCKET) return;
  sockaddr_storage ss;
  const socklen_t n = bb_net_to_sa_(a, ss);
  if (!n) return;
  if (bb_net_.firewall) {
    std::lock_guard<std::mutex> g(bb_net_.fwM);
    bb_net_.contacted.insert(bb_net_fw_key_(a));
  }
  sendto(s, d.data(), static_cast<int>(d.size()), 0, reinterpret_cast<const sockaddr*>(&ss), n);
}

// Testschalter BLTZNXT_NET_DROP: verwirft einen Anteil der Pakete beider Richtungen.
inline bool bb_net_dropped_() {
  return bb_net_.drop > 0 && static_cast<int>(bb_net_.rng() % 100) < bb_net_.drop;
}

inline void bb_net_send_peer_(bb_NetPeer_& p, const std::string& d) {
  if (!bb_net_dropped_()) bb_net_sendto_(p.sock, p.addr, d);
}

// ============================================================
// Kanaele
// ============================================================

inline int bb_net_rto_(const bb_NetPeer_& p) {
  return std::max(30, std::min(1000, static_cast<int>(p.srtt * 2) + 10));
}

inline void bb_net_pump_(bb_NetPeer_& p, int64_t now) {
  // Hoechstens BB_NET_WINDOW unbestaetigte Pakete, und nie weiter als das
  // Empfangsfenster (BB_NET_RECV_AHEAD) vor dem aeltesten unbestaetigten:
  // der Empfaenger verwirft, was weiter voraus liegt.
  while (!p.waiting.empty() && p.unacked.size() < BB_NET_WINDOW &&
         (p.unacked.empty() || p.nextSeq - p.unacked.begin()->first < BB_NET_RECV_AHEAD)) {
    const uint32_t seq = p.nextSeq++;
    bb_NetW_ w = bb_net_pkt_(BB_NK_REL);
    w.u32(seq);
    w.b += p.waiting.front();
    p.waiting.pop_front();
    bb_NetOut_& o = p.unacked[seq];
    o.pkt = std::move(w.b);
    o.sent = now;
    o.rto = bb_net_rto_(p);
    o.tries = 1;
    bb_net_send_peer_(p, o.pkt);
  }
}

inline void bb_net_send_rel_(bb_NetPeer_& p, const std::string& payload) {
  size_t off = 0;
  const size_t n = payload.size();
  do {
    const size_t len = std::min(BB_NET_FRAG, n - off);
    std::string rec(1, static_cast<char>(off + len >= n ? 1 : 0));
    rec.append(payload, off, len);
    p.waiting.push_back(std::move(rec));
    off += len;
  } while (off < n);
  bb_net_pump_(p, bb_net_now_());
}

inline void bb_net_send_unrel_(bb_NetPeer_& p, const std::string& payload) {
  const size_t cnt = std::max<size_t>(1, (payload.size() + BB_NET_FRAG - 1) / BB_NET_FRAG);
  if (cnt > 65535) return;
  const uint32_t id = ++p.unrelId;
  for (size_t i = 0; i < cnt; ++i) {
    bb_NetW_ w = bb_net_pkt_(BB_NK_UNREL);
    w.u32(id);
    w.u16(static_cast<int>(i));
    w.u16(static_cast<int>(cnt));
    w.b.append(payload, i * BB_NET_FRAG, BB_NET_FRAG);
    bb_net_send_peer_(p, w.b);
  }
}

inline void bb_net_send_(bb_NetPeer_& p, const std::string& payload, bool reliable) {
  if (reliable) bb_net_send_rel_(p, payload);
  else bb_net_send_unrel_(p, payload);
}

inline void bb_net_flush_acks_(bb_NetPeer_& p) {
  size_t i = 0;
  while (i < p.acks.size()) {
    const size_t n = std::min<size_t>(280, p.acks.size() - i);
    bb_NetW_ w = bb_net_pkt_(BB_NK_ACK);
    w.u16(static_cast<int>(n));
    for (size_t k = 0; k < n; ++k) w.u32(p.acks[i + k]);
    bb_net_send_peer_(p, w.b);
    i += n;
  }
  p.acks.clear();
}

inline bb_NetPeer_& bb_net_new_peer_(int machine, const bb_NetAddr_& addr, bb_socket_t sock) {
  bb_NetPeer_& p = bb_net_.peers[machine];
  p = bb_NetPeer_();
  p.machine = machine;
  p.addr = addr;
  p.sock = sock;
  p.lastRecv = p.lastPing = bb_net_now_();
  return p;
}

// ============================================================
// Sitzungsnachrichten
// ============================================================

inline std::string bb_net_msg_payload_(const bb_NetMsg_& m) {
  bb_NetW_ w;
  w.u8(BB_NS_MSG);
  w.i32(m.type);
  w.i32(m.from);
  w.i32(m.to);
  w.str(m.data);
  return w.b;
}
inline std::string bb_net_padd_payload_(int id, const bb_NetPlayer_& pl) {
  bb_NetW_ w;
  w.u8(BB_NS_PADD);
  w.i32(id);
  w.i32(pl.machine);
  w.str(pl.name);
  return w.b;
}
inline std::string bb_net_id_payload_(int kind, int id) {
  bb_NetW_ w;
  w.u8(kind);
  w.i32(id);
  return w.b;
}
inline std::string bb_net_madd_payload_(int id, const bb_NetMachine_& mc) {
  bb_NetW_ w;
  w.u8(BB_NS_MADD);
  w.i32(id);
  bb_net_put_addrs_(w, mc.addrs);
  w.i32(mc.order);
  return w.b;
}

inline void bb_net_queue_msg_(bb_NetMsg_ m) {
  auto& S = bb_net_;
  if (S.queueBytes + m.data.size() > BB_NET_MAX_QUEUE) {
    if (!S.queueWarned) {
      S.queueWarned = true;
      std::cerr << "Net: more than " << (BB_NET_MAX_QUEUE >> 20)
                << " MB of messages wait for RecvNetMsg; further messages are dropped\n";
      bb_net_log_("messages dropped: the program does not read them (RecvNetMsg)");
    }
    return;
  }
  S.queueBytes += m.data.size();
  S.queue.push_back(std::move(m));
}

inline void bb_net_event_(int type, int from) {
  bb_NetMsg_ m;
  m.type = type;
  m.from = from;
  bb_net_.queue.push_back(std::move(m));
}

// Ein fremder Spieler ist gegangen: austragen, Namen behalten (BUG-240), 101
inline void bb_net_player_left_(int id) {
  auto& S = bb_net_;
  const auto it = S.players.find(id);
  if (it != S.players.end()) {
    S.goneNames[id] = it->second.name;
    S.players.erase(it);
  }
  bb_net_event_(101, id);
}

// Eine Nachricht so verteilen, wie der Host es tut. origin = Programm, von dem
// sie kommt. An alle: alle ausser dem Absender. An einen Spieler: an dessen
// Programm, auch an das eigene (lokal an lokal).
inline void bb_net_route_(int origin, const bb_NetMsg_& msg, const std::string& payload, bool reliable) {
  auto& S = bb_net_;
  if (msg.to == 0) {
    if (origin != S.myMachine) bb_net_queue_msg_(msg);
    for (auto& [mid, p] : S.peers)
      if (mid != origin) bb_net_send_(p, payload, reliable);
    return;
  }
  const auto it = S.players.find(msg.to);
  if (it == S.players.end()) return;
  const int owner = it->second.machine;
  if (owner == S.myMachine) bb_net_queue_msg_(msg);
  else if (owner != origin) {
    const auto pit = S.peers.find(owner);
    if (pit != S.peers.end()) bb_net_send_(pit->second, payload, reliable);
  }
}

// Ein Programm verlaesst die Sitzung: seine Spieler gehen (101), der Host
// sagt es den anderen.
inline void bb_net_remove_machine_(int machine, const char* why = nullptr) {
  auto& S = bb_net_;
  if (S.isHost && why && S.machines.count(machine))
    bb_net_log_(std::string("a program left the game (") + why + "), " + std::to_string(S.machines.size() - 1) +
                " program(s) remain");
  std::vector<int> ids;
  for (auto& [id, pl] : S.players)
    if (pl.machine == machine) ids.push_back(id);
  S.peers.erase(machine);
  for (int id : ids) {
    bb_net_player_left_(id);
    if (S.isHost)
      for (auto& [mid, p] : S.peers) bb_net_send_rel_(p, bb_net_id_payload_(BB_NS_PDEL, id));
  }
  S.machines.erase(machine);
  if (S.isHost)
    for (auto& [mid, p] : S.peers) bb_net_send_rel_(p, bb_net_id_payload_(BB_NS_MDEL, machine));
}

inline void bb_net_reg_start_();
inline void bb_net_upnp_start_();
inline void bb_net_stun_start_();

inline void bb_net_become_host_(int64_t now) {
  auto& S = bb_net_;
  S.isHost = true;
  S.hostMachine = S.myMachine;
  S.migrating = false;
  S.pendingOut.clear();
  int maxId = S.myMachine, maxOrder = 0;
  for (auto& [id, mc] : S.machines) { maxId = std::max(maxId, id); maxOrder = std::max(maxOrder, mc.order); }
  S.nextMachine = maxId + 1;
  S.nextOrder = maxOrder + 1;
  S.resumeDeadline = now + BB_NET_MIGRATE;
  if (S.sockH[0] == BB_INVALID_SOCKET && S.sockH[1] == BB_INVALID_SOCKET) bb_net_open_host_(bb_net_port_());
  bb_net_log_(std::string("migration: this program is the host now, game port IPv4 ") +
              (S.sockH[0] != BB_INVALID_SOCKET ? "yes" : "no") + ", IPv6 " +
              (S.sockH[1] != BB_INVALID_SOCKET ? "yes" : "no") + ", " + std::to_string(S.machines.size()) +
              " program(s) expected");
  // An alle Adressen aller anderen Rechner klopfen (NETWORK.md, "IPv4 durch
  // NAT", Punkt 7, Paket S4): dieser Rechner hat bisher nur mit dem alten Host
  // gesprochen; ohne eigene Pakete verwerfen sein NAT bzw. die Firewall seines
  // Routers die RESUME-Bitten der anderen. Ihre Adressen sind die, unter denen
  // der alte Host sie sah (hinter einem NAT ihre Abbildung), und die, die sie
  // selbst genannt haben.
  {
    const std::string knock = bb_net_pkt_(BB_NK_KNOCK).b;
    int knocked = 0;
    for (auto& [id, mc] : S.machines) {
      if (id == S.myMachine) continue;
      for (auto& a : mc.addrs) {
        const bb_socket_t s = bb_net_sock_for_(a);
        if (s == BB_INVALID_SOCKET) continue;
        for (int i = 0; i < 3; ++i) bb_net_sendto_(s, a, knock);
        ++knocked;
      }
    }
    if (knocked) bb_net_log_("migration: knocked at " + std::to_string(knocked) + " address(es) of the other programs");
  }
  bb_net_event_(102, -1);
  bb_net_reg_start_();
  bb_net_upnp_start_();
  bb_net_stun_start_();
}

// Der Client hat den Host verloren (BYE oder Zeitueberschreitung).
// Familien einer Adressliste fuers Log: "2 addresses (IPv6, IPv4)"
inline std::string bb_net_fams_text_(const bb_NetAddrs_& l) {
  std::string t;
  for (auto& a : l) t += (t.empty() ? "" : ", ") + std::string(bb_net_fam_name_(a.fam));
  return std::to_string(l.size()) + (l.size() == 1 ? " address (" : " addresses (") + t + ")";
}

inline void bb_net_host_gone_(int64_t now, const char* why = "timeout") {
  auto& S = bb_net_;
  const int old = S.hostMachine;
  bb_net_log_(std::string("host lost (") + why + ")");
  S.migrateBegin = now;
  S.peers.clear();
  std::vector<int> ids;
  for (auto& [id, pl] : S.players)
    if (pl.machine == old) ids.push_back(id);
  for (int id : ids) bb_net_player_left_(id);
  S.machines.erase(old);
  int cand = 0, best = INT_MAX;
  for (auto& [id, mc] : S.machines)
    if (mc.order < best) { best = mc.order; cand = id; }
  if (cand == S.myMachine) {
    bb_net_become_host_(now);
  } else if (cand == 0) {
    bb_net_log_("session lost: no program left to take over");
    S.lost = true;
    bb_net_event_(200, 0);
  } else {
    bb_net_log_("migration: reconnecting to the new host at " + bb_net_fams_text_(S.machines[cand].addrs));
    S.migrating = true;
    S.candidate = cand;
    S.migrateStart = now;
    S.migrateLast = 0;
  }
}

// Eine vollstaendige Sitzungsnachricht von Programm `machine`.
inline void bb_net_deliver_(int machine, const std::string& pl, bool reliable) {
  auto& S = bb_net_;
  bb_NetR_ r(pl);
  const int kind = r.u8();
  if (kind == BB_NS_MSG) {
    bb_NetMsg_ m;
    m.type = r.i32();
    m.from = r.i32();
    m.to = r.i32();
    m.data = r.str();
    if (!r.ok) return;
    if (S.isHost) bb_net_route_(machine, m, pl, reliable);
    else bb_net_queue_msg_(std::move(m));
  } else if (kind == BB_NS_PADD) {
    const int id = r.i32();
    bb_NetPlayer_ p;
    p.machine = r.i32();
    p.name = r.str();
    if (!r.ok || S.players.count(id) || S.players.size() >= BB_NET_MAX_PLAYERS || p.name.size() > BB_NET_MAX_NAME)
      return;
    // Beim Host: nur Spieler des Absenders, mit einer Kennung, wie CreateNetPlayer sie vergibt
    if (S.isHost && (p.machine != machine || (id >> 16) != machine || (id & 0xFFFF) == 0)) return;
    S.players[id] = p;
    bb_net_event_(100, id);
    if (S.isHost)
      for (auto& [mid, peer] : S.peers)
        if (mid != machine) bb_net_send_rel_(peer, pl);
  } else if (kind == BB_NS_PDEL) {
    const int id = r.i32();
    const auto it = S.players.find(id);
    if (!r.ok || it == S.players.end()) return;
    if (S.isHost && it->second.machine != machine) return;
    bb_net_player_left_(id);
    if (S.isHost)
      for (auto& [mid, peer] : S.peers)
        if (mid != machine) bb_net_send_rel_(peer, pl);
  } else if (kind == BB_NS_MADD && !S.isHost) {
    const int id = r.i32();
    bb_NetMachine_ mc;
    mc.addrs = bb_net_get_addrs_(r);
    mc.order = r.i32();
    if (r.ok && (S.machines.count(id) || S.machines.size() < BB_NET_MAX_MACHINES)) S.machines[id] = mc;
  } else if (kind == BB_NS_MDEL && !S.isHost) {
    const int id = r.i32();
    if (r.ok && id != S.myMachine) S.machines.erase(id);
  }
}

// ============================================================
// Pakete empfangen
// ============================================================

inline bb_NetPeer_* bb_net_find_peer_(const bb_NetAddr_& from) {
  for (auto& [mid, p] : bb_net_.peers)
    if (bb_net_same_addr_(p.addr, from)) return &p;
  return nullptr;
}

inline void bb_net_reject_(bb_socket_t s, const bb_NetAddr_& to, uint32_t nonce, int code, const std::string& detail) {
  bb_NetW_ w = bb_net_pkt_(BB_NK_REJECT);
  w.u32(nonce);
  w.u8(code);
  w.str(detail);
  bb_net_sendto_(s, to, w.b);
}

inline void bb_net_send_welcome_(bb_socket_t s, const bb_NetAddr_& to, uint32_t nonce, int machine) {
  auto& S = bb_net_;
  bb_NetW_ w = bb_net_pkt_(BB_NK_WELCOME);
  w.u32(nonce);
  w.i32(machine);
  w.i32(S.myMachine);
  w.u32(S.token);
  w.str(S.gameName);
  w.u16(static_cast<int>(S.machines.size()));
  for (auto& [id, mc] : S.machines) { w.i32(id); bb_net_put_addrs_(w, mc.addrs); w.i32(mc.order); }
  w.u32(static_cast<uint32_t>(S.players.size()));
  for (auto& [id, pl] : S.players) { w.i32(id); w.i32(pl.machine); w.str(pl.name); }
  bb_net_sendto_(s, to, w.b);
}

inline void bb_net_on_join_(bb_socket_t s, const bb_NetAddr_& from, bb_NetR_& r, int version) {
  auto& S = bb_net_;
  const std::string app = bb_net_lower_(r.str()), name = r.str();
  const uint32_t nonce = r.u32();
  if (!r.ok || !S.started || !S.isHost) return;
  const bb_NetAddrs_ own = version == BB_NET_VERSION ? bb_net_get_addrs_(r) : bb_NetAddrs_();
  if (!r.ok) return;
  if (version != BB_NET_VERSION) { bb_net_reject_(s, from, nonce, BB_NR_PROTOCOL, std::to_string(BB_NET_VERSION)); return; }
  if (app != bb_net_app_()) { bb_net_reject_(s, from, nonce, BB_NR_APP, bb_net_app_()); return; }
  if (!name.empty() && bb_net_lower_(name) != bb_net_lower_(S.gameName)) {
    bb_net_reject_(s, from, nonce, BB_NR_NAME, S.gameName);
    return;
  }
  if (S.lost) { bb_net_reject_(s, from, nonce, BB_NR_CLOSED, ""); return; }
  const bool knownNonce = S.joinNonces.count(nonce) && S.peers.count(S.joinNonces[nonce]);
  if (!knownNonce && S.machines.size() >= BB_NET_MAX_MACHINES) {
    bb_net_reject_(s, from, nonce, BB_NR_FULL, std::to_string(BB_NET_MAX_MACHINES));
    return;
  }
  const auto known = S.joinNonces.find(nonce);
  if (known != S.joinNonces.end() && S.peers.count(known->second)) {
    // Schon aufgenommen: WELCOME ging verloren - oder derselbe Beitritt kommt
    // ueber eine zweite Adresse (der Client fragt alle Adressen des Spiels).
    // Die bleibt ohne Antwort, sonst entstuende ein zweiter Rechner.
    if (bb_net_same_addr_(S.peers[known->second].addr, from)) bb_net_send_welcome_(s, from, nonce, known->second);
    else bb_net_log_(std::string("a join arrived again over ") + bb_net_fam_name_(from.fam) + ", ignored");
    return;
  }
  const int id = S.nextMachine++;
  bb_NetMachine_ mc;
  mc.addrs = bb_net_merge_addrs_(from, own);   // wie der Host ihn sieht, dann was er selbst angibt
  mc.order = S.nextOrder++;
  for (auto& [mid, p] : S.peers) bb_net_send_rel_(p, bb_net_madd_payload_(id, mc));
  S.machines[id] = mc;
  bb_net_new_peer_(id, from, s);
  S.joinNonces[nonce] = id;
  bb_net_send_welcome_(s, from, nonce, id);
  bb_net_log_(std::string("a program joined over ") + bb_net_fam_name_(from.fam) + " (" + bb_net_class_(from) +
              "), it reports " + bb_net_fams_text_(own) + "; " + std::to_string(S.machines.size()) +
              " program(s) in the game");
}

inline void bb_net_on_welcome_(const bb_NetAddr_& from, bb_socket_t s, bb_NetR_& r) {
  auto& S = bb_net_;
  const uint32_t nonce = r.u32();
  if (!S.joining || S.joinResult != 0 || nonce != S.joinNonce) return;
  const int mine = r.i32(), host = r.i32();
  const uint32_t token = r.u32();
  const std::string game = r.str();
  std::map<int, bb_NetMachine_> machines;
  const int nm = r.u16();
  for (int i = 0; i < nm && r.ok; ++i) {
    const int id = r.i32();
    bb_NetMachine_& mc = machines[id];
    mc.addrs = bb_net_get_addrs_(r);
    mc.order = r.i32();
  }
  std::map<int, bb_NetPlayer_> players;
  const uint32_t np = r.u32();
  for (uint32_t i = 0; i < np && r.ok; ++i) {
    const int id = r.i32();
    bb_NetPlayer_& pl = players[id];
    pl.machine = r.i32();
    pl.name = r.str();
  }
  if (!r.ok) return;
  S.myMachine = mine;
  S.hostMachine = host;
  S.token = token;
  S.gameName = game;
  S.machines = std::move(machines);
  S.players = std::move(players);
  S.isHost = false;
  S.lost = false;
  S.localCounter = 0;
  S.queue.clear();
  S.queueBytes = 0;
  S.cur = bb_NetMsg_();
  bb_net_new_peer_(host, from, s);
  // Wie im Original: gleich nach dem Beitritt je eine 100 fuer jeden, der schon da ist.
  for (auto& [id, pl] : S.players) bb_net_event_(100, id);
  S.started = true;
  S.joinResult = 1;
}

inline void bb_net_on_resume_(bb_socket_t s, const bb_NetAddr_& from, bb_NetR_& r) {
  auto& S = bb_net_;
  const uint32_t token = r.u32();
  const int machine = r.i32();
  if (!r.ok || !S.started || !S.isHost || token != S.token || machine == S.myMachine ||
      !S.machines.count(machine))
    return;
  bb_NetW_ ok = bb_net_pkt_(BB_NK_RESUMED);
  ok.u32(S.token);
  const auto it = S.peers.find(machine);
  if (it != S.peers.end()) {
    // Schon zurueck: die Antwort ging verloren - oder dieselbe Bitte kommt
    // ueber eine zweite Adresse (der Client fragt alle). Die bleibt ohne
    // Antwort, sonst wechselte die Verbindung mitten im Lauf die Adresse.
    if (bb_net_same_addr_(it->second.addr, from)) bb_net_sendto_(s, from, ok.b);
    return;
  }
  bb_NetMachine_& mc = S.machines[machine];
  mc.addrs = bb_net_merge_addrs_(from, mc.addrs);
  bb_NetPeer_& p = bb_net_new_peer_(machine, from, s);
  bb_net_sendto_(s, from, ok.b);
  bb_net_log_(std::string("migration: a program reconnected over ") + bb_net_fam_name_(from.fam));
  // Der Zurueckgekehrte bekommt den Stand des neuen Hosts, die anderen seine neue Adresse.
  for (auto& [id, m] : S.machines) bb_net_send_rel_(p, bb_net_madd_payload_(id, m));
  for (auto& [id, pl] : S.players)
    if (pl.machine != machine) bb_net_send_rel_(p, bb_net_padd_payload_(id, pl));
  for (auto& [mid, q] : S.peers)
    if (mid != machine) bb_net_send_rel_(q, bb_net_madd_payload_(machine, mc));
}

inline void bb_net_on_resumed_(const bb_NetAddr_& from, bb_socket_t s, bb_NetR_& r) {
  auto& S = bb_net_;
  const uint32_t token = r.u32();
  if (!r.ok || !S.migrating || token != S.token) return;
  S.migrating = false;
  S.hostMachine = S.candidate;
  bb_net_log_(std::string("migration: reconnected to the new host over ") + bb_net_fam_name_(from.fam) + " after " +
              bb_net_secs_(bb_net_now_() - S.migrateBegin));
  bb_NetPeer_& p = bb_net_new_peer_(S.candidate, from, s);
  for (auto& pl : S.pendingOut) bb_net_send_rel_(p, pl);
  S.pendingOut.clear();
}

inline void bb_net_on_rel_(int machine, bb_NetR_& r) {
  auto& S = bb_net_;
  bb_NetPeer_* p = &S.peers[machine];
  const uint32_t seq = r.u32();
  if (!r.ok) return;
  // Zu weit voraus: verwerfen und NICHT bestaetigen, damit der Sender es
  // spaeter noch einmal schickt. Schon Erhaltenes wird (wieder) bestaetigt.
  if (seq >= p->recvNext && seq - p->recvNext >= BB_NET_RECV_AHEAD) return;
  p->acks.push_back(seq);
  if (seq < p->recvNext || p->recvBuf.count(seq)) return;
  p->recvBuf[seq] = r.rest();
  for (;;) {
    auto it = p->recvBuf.find(p->recvNext);
    if (it == p->recvBuf.end()) break;
    std::string rec = std::move(it->second);
    p->recvBuf.erase(it);
    ++p->recvNext;
    if (rec.empty()) continue;
    const bool last = (rec[0] & 1) != 0;
    if (!p->reasmSkip && p->reasm.size() + rec.size() - 1 > BB_NET_MAX_MSG) {
      p->reasm.clear();   // zu gross: bis zur Endmarke verwerfen
      p->reasmSkip = true;
      bb_net_log_("a message over " + std::to_string(BB_NET_MAX_MSG >> 20) + " MB was dropped");
    }
    if (p->reasmSkip) {
      if (last) p->reasmSkip = false;
      continue;
    }
    p->reasm.append(rec, 1, std::string::npos);
    if (last) {
      std::string whole;
      whole.swap(p->reasm);
      bb_net_deliver_(machine, whole, true);
      const auto again = S.peers.find(machine);   // die Nachricht kann die Sitzung veraendert haben
      if (again == S.peers.end()) return;
      p = &again->second;
    }
  }
}

inline void bb_net_on_unrel_(int machine, bb_NetR_& r, int64_t now) {
  bb_NetPeer_& p = bb_net_.peers[machine];
  const uint32_t id = r.u32();
  const int idx = r.u16(), cnt = r.u16();
  if (!r.ok || cnt < 1 || idx >= cnt || static_cast<size_t>(cnt) > BB_NET_MAX_MSG / BB_NET_FRAG + 1) return;
  std::string chunk = r.rest();
  if (chunk.size() > BB_NET_FRAG) return;
  if (cnt == 1) { bb_net_deliver_(machine, chunk, false); return; }
  if (!p.unrel.count(id) && p.unrel.size() >= BB_NET_MAX_UNREL) return;
  bb_NetUnrelAsm_& a = p.unrel[id];
  if (a.parts.empty()) { a.parts.resize(cnt); a.start = now; }
  if (static_cast<int>(a.parts.size()) != cnt || !a.parts[idx].empty()) return;
  a.parts[idx] = std::move(chunk);
  if (++a.got < cnt) return;
  std::string whole;
  for (auto& s : a.parts) whole += s;
  p.unrel.erase(id);
  bb_net_deliver_(machine, whole, false);
}

inline void bb_net_on_packet_(bb_socket_t s, const bb_NetAddr_& from, const std::string& d, int64_t now) {
  auto& S = bb_net_;
  if (d.size() < 5 || d.compare(0, 3, "BNX") != 0) return;
  const int version = static_cast<unsigned char>(d[3]), kind = static_cast<unsigned char>(d[4]);
  bb_NetR_ r(d, 5);
  if (kind == BB_NK_JOIN) { bb_net_on_join_(s, from, r, version); return; }
  if (kind == BB_NK_REJECT) {
    const uint32_t nonce = r.u32();
    const int code = r.u8();
    const std::string detail = r.str();
    if (!r.ok || !S.joining || S.joinResult != 0 || nonce != S.joinNonce) return;
    auto shown = [](const std::string& app) { return app.empty() ? std::string("(no NetGameApp)") : "'" + app + "'"; };
    if (code == BB_NR_PROTOCOL)
      S.joinReason = "host speaks protocol " + detail + ", this program " + std::to_string(BB_NET_VERSION);
    else if (code == BB_NR_APP)
      S.joinReason = "host runs " + shown(detail) + ", this program is " + shown(bb_net_app_());
    else if (code == BB_NR_NAME)
      S.joinReason = "host's game is '" + detail + "', not '" + S.joinName + "'";
    else if (code == BB_NR_FULL)
      S.joinReason = "the game is full (" + detail + " programs)";
    else
      S.joinReason = "the game is closed";
    S.joinReject = code;
    S.joinResult = -1;
    return;
  }
  if (version != BB_NET_VERSION) return;
  if (kind == BB_NK_DISCOVER) {
    const std::string app = bb_net_lower_(r.str());
    if (!r.ok || !S.started || !S.isHost || S.lost || app != bb_net_app_()) return;
    bb_NetW_ w = bb_net_pkt_(BB_NK_OFFER);
    w.u32(S.token);
    w.str(S.gameName);
    w.u16(static_cast<int>(S.players.size()));
    bb_net_sendto_(s, from, w.b);
    return;
  }
  if (kind == BB_NK_OFFER) {
    const uint32_t token = r.u32();
    const std::string name = r.str();
    const int players = r.u16();
    if (!r.ok || !S.collecting || (S.started && token == S.token)) return;
    if (S.offers.size() >= BB_NET_MAX_OFFERS) return;
    for (auto& o : S.offers)
      if (o.token == token) return;
    bb_NetOffer_ o;
    o.name = name;
    o.addr = from;
    o.addrs = {from};
    o.players = players;
    o.lan = 1;
    o.token = token;
    S.offers.push_back(o);
    return;
  }
  if (kind == BB_NK_WELCOME) { bb_net_on_welcome_(from, s, r); return; }
  if (kind == BB_NK_RESUME) { bb_net_on_resume_(s, from, r); return; }
  if (kind == BB_NK_RESUMED) { bb_net_on_resumed_(from, s, r); return; }

  bb_NetPeer_* p = bb_net_find_peer_(from);
  if (!p) return;
  if (bb_net_dropped_()) return;
  p->lastRecv = now;
  const int machine = p->machine;
  switch (kind) {
    case BB_NK_REL: bb_net_on_rel_(machine, r); break;
    case BB_NK_UNREL: bb_net_on_unrel_(machine, r, now); break;
    case BB_NK_ACK: {
      const int n = r.u16();
      for (int i = 0; i < n && r.ok; ++i) {
        const auto it = p->unacked.find(r.u32());
        if (it == p->unacked.end()) continue;
        if (it->second.tries == 1)
          p->srtt = p->srtt * 0.875 + 0.125 * static_cast<double>(now - it->second.sent);
        p->unacked.erase(it);
      }
      bb_net_pump_(*p, now);
      break;
    }
    case BB_NK_PING: {
      bb_NetW_ w = bb_net_pkt_(BB_NK_PONG);
      w.u32(r.u32());
      bb_net_send_peer_(*p, w.b);
      break;
    }
    case BB_NK_PONG: {
      const uint32_t t = r.u32();
      const double rtt = static_cast<double>(static_cast<uint32_t>(now) - t);
      if (r.ok && rtt >= 0 && rtt < 10000) p->srtt = p->srtt * 0.875 + 0.125 * rtt;
      break;
    }
    case BB_NK_BYE:
      if (S.isHost) bb_net_remove_machine_(machine, "left");
      else if (machine == S.hostMachine) bb_net_host_gone_(now, "left");
      break;
  }
}

// ============================================================
// STUN (NETWORK.md, "IPv4 durch NAT: STUN und Hole Punching", Paket S1)
// ============================================================
//
// Ein STUN-Server (RFC 8489) antwortet auf einen Binding Request mit der
// Adresse und dem Port, unter denen das Paket bei ihm ankam, also hinter allen
// NATs. Der Host fragt vom IPv4-Spielsocket aus, sonst stimmt der Port nicht;
// die Antwort kommt deshalb dort an, und der I/O-Thread erkennt sie am Magic
// Cookie, bevor er "BNX" erwartet ("BNX" beginnt mit 0x42, STUN mit zwei
// Null-Bits). Fragt er zwei Server und sehen beide dieselbe Abbildung, haengt
// der Rechner hinter einem NAT, durch den Hole Punching gehen sollte. Ins Log
// kommt nur die Klasse, keine Adresse und kein Port. Danach haelt eine Anfrage
// alle 25 s die Abbildung offen und bemerkt, wenn sie sich aendert.

inline constexpr int      BB_NET_STUN_RETRY  = 500;     // ms bis zur Wiederholung
inline constexpr int      BB_NET_STUN_TRIES  = 3;
inline constexpr int      BB_NET_STUN_KEEP   = 25000;   // Wachhalten (Punkt 4)
inline constexpr int      BB_NET_STUN_PORT   = 3478;    // Vorgabe ohne Port
inline constexpr size_t   BB_NET_STUN_MAX    = 4;       // Server je Liste
inline constexpr uint32_t BB_NET_STUN_COOKIE = 0x2112A442;

inline bool bb_net_resolve_(const std::string& text, bb_NetAddr_& out, int want_fam);

inline std::string bb_net_stun_list_() {
  return bb_net_trim_(bb_net_.extStunSet ? bb_net_.extStun : bb_net_.codeStun);
}

// STUN nur mit Listen-Server: ohne ihn vermittelt niemand die Abbildung, und
// ein reines LAN-Spiel soll nichts ins Internet schicken. Tests an 127.0.0.1
// oder ::1 fragen nur Server, die der Test selbst nennt (wie bei UPnP).
inline bool bb_net_stun_on_() {
  auto& S = bb_net_;
  const std::string list = bb_net_stun_list_();
  if (list.empty() || list == "0" || bb_net_server_().empty()) return false;
  if (!S.extStunSet && bb_net_bound_() && (!S.bind[0].fam || bb_net_loopback_(S.bind[0]))) return false;
  return true;
}

// Binding Request: Typ 0x0001, Laenge 0, Magic Cookie, 12 Byte Kennung
inline void bb_net_stun_new_request_(bb_NetStunSrv_& v) {
  v.tx.assign(12, '\0');
  for (auto& c : v.tx) c = static_cast<char>(bb_net_.rng() & 0xFF);
  v.pkt = std::string("\x00\x01\x00\x00\x21\x12\xA4\x42", 8) + v.tx;
}

// true, wenn d ein STUN-Paket ist; tx = Kennung, mapped = Abbildung (fam 0,
// wenn die Antwort keine IPv4-Adresse traegt). XOR-MAPPED-ADDRESS geht vor
// MAPPED-ADDRESS (aeltere Server senden nur das zweite).
inline bool bb_net_stun_parse_(const std::string& d, std::string& tx, bb_NetAddr_& mapped) {
  const auto* u = reinterpret_cast<const unsigned char*>(d.data());
  if (d.size() < 20 || (u[0] & 0xC0) != 0 || d.compare(4, 4, "\x21\x12\xA4\x42", 4) != 0) return false;
  tx = d.substr(8, 12);
  mapped = bb_NetAddr_();
  if (((u[0] << 8) | u[1]) != 0x0101) return true;   // keine Erfolgsantwort
  const size_t end = std::min(d.size(), 20 + static_cast<size_t>((u[2] << 8) | u[3]));
  bb_NetAddr_ plain;
  for (size_t p = 20; p + 4 <= end;) {
    const int at = (u[p] << 8) | u[p + 1];
    const size_t al = static_cast<size_t>((u[p + 2] << 8) | u[p + 3]);
    if (p + 4 + al > end) break;
    const unsigned char* v = u + p + 4;
    if ((at == 0x0020 || at == 0x0001) && al >= 8 && v[1] == 0x01) {
      int port = (v[2] << 8) | v[3];
      uint32_t ip = (static_cast<uint32_t>(v[4]) << 24) | (v[5] << 16) | (v[6] << 8) | v[7];
      if (at == 0x0020) {
        port ^= BB_NET_STUN_COOKIE >> 16;
        ip ^= BB_NET_STUN_COOKIE;
        mapped = bb_net_addr4_(ip, port);
        return true;
      }
      plain = bb_net_addr4_(ip, port);
    }
    p += 4 + ((al + 3) & ~static_cast<size_t>(3));
  }
  mapped = plain;
  return true;
}

// Namen aufloesen, in einem eigenen Thread (getaddrinfo kann dauern); danach
// beginnt der I/O-Thread die Messung.
inline void bb_net_stun_run_(int gen, std::string list) {
  std::vector<bb_NetAddr_> addrs;
  for (size_t a0 = 0; addrs.size() < BB_NET_STUN_MAX;) {
    const size_t comma = list.find(',', a0);
    std::string one = bb_net_trim_(list.substr(a0, comma == std::string::npos ? std::string::npos : comma - a0));
    if (!one.empty()) {
      if (one.find(':') == std::string::npos) one += ":" + std::to_string(BB_NET_STUN_PORT);
      bb_NetAddr_ a;
      if (!bb_net_resolve_(one, a, 4)) a = bb_NetAddr_();
      addrs.push_back(a);
    }
    if (comma == std::string::npos) break;
    a0 = comma + 1;
  }
  auto& S = bb_net_;
  std::lock_guard<std::mutex> g(S.m);
  if (S.stunGen != gen) return;
  S.stunSrv.clear();
  for (auto& a : addrs) {
    bb_NetStunSrv_ v;
    v.addr = a;
    S.stunSrv.push_back(v);
  }
  S.stunPhase = 1;
}

// unter dem Mutex aufrufen; beim Hosten und nach einer Migration
inline void bb_net_stun_start_() {
  auto& S = bb_net_;
  const int gen = ++S.stunGen;
  S.stunPhase = 0;
  S.stunSrv.clear();
  S.stunKeep = -1;
  S.stunKeepWarned = false;
  S.stunMap = bb_NetAddr_();
  if (!S.isHost || S.sockH[0] == BB_INVALID_SOCKET || !bb_net_stun_on_()) return;
  std::thread(bb_net_stun_run_, gen, bb_net_stun_list_()).detach();
}

inline void bb_net_stun_send_(bb_NetStunSrv_& v, int64_t now) {
  if (v.tries == 0) bb_net_stun_new_request_(v);
  bb_net_sendto_(bb_net_.sockH[0], v.addr, v.pkt);
  v.sent = now;
  ++v.tries;
}

// Ergebnis der ersten Messung ins Log (Punkt 3)
inline void bb_net_stun_judge_() {
  auto& S = bb_net_;
  int answered = 0;
  bool differ = false;
  for (size_t i = 0; i < S.stunSrv.size(); ++i) {
    const bb_NetStunSrv_& v = S.stunSrv[i];
    if (!v.answered) continue;
    if (!answered++) { S.stunMap = v.mapped; S.stunKeep = static_cast<int>(i); }
    else if (!bb_net_same_addr_(v.mapped, S.stunMap)) differ = true;
  }
  const std::string asked = std::to_string(S.stunSrv.size()) + " server(s)";
  if (!answered) {
    bb_net_log_("STUN: no answer from " + asked);
    std::cerr << "Net STUN: no server answered; others can reach this game through NAT only with a forwarded port\n";
    return;
  }
  bb_NetAddr_ own = S.bind[0].fam ? S.bind[0] : bb_net_outgoing_ip_(4);
  own.port = bb_net_sock_port_(S.sockH[0]);
  std::string what;
  if (!differ && bb_net_same_addr_(own, S.stunMap)) what = "no NAT";
  else if (answered < 2) what = "mapping not compared (one server answered)";
  else what = differ ? "mapping changes per destination" : "mapping stable";
  bb_net_log_("STUN: " + std::to_string(answered) + " of " + asked + " answered; " + bb_net_class_(S.stunMap) +
              ", " + what);
  if (what == "no NAT") S.stunKeep = -1;   // nichts wach zu halten
}

// Im Takt des I/O-Threads, unter dem Mutex
inline void bb_net_stun_tick_(int64_t now) {
  auto& S = bb_net_;
  // Client beim Beitritt (Paket S3): bis zu 3 Anfragen vom Client-Socket
  if (S.joining && S.joinStunOn && !S.joinMap.fam && S.sockC[0] != BB_INVALID_SOCKET &&
      S.joinStun.tries < BB_NET_STUN_TRIES && (S.joinStun.tries == 0 || now - S.joinStun.sent >= BB_NET_STUN_RETRY)) {
    if (S.joinStun.tries == 0) bb_net_stun_new_request_(S.joinStun);
    bb_net_sendto_(S.sockC[0], S.joinStun.addr, S.joinStun.pkt);
    S.joinStun.sent = now;
    ++S.joinStun.tries;
  }
  if (!S.stunPhase || !S.isHost || S.sockH[0] == BB_INVALID_SOCKET) return;
  if (S.stunPhase == 1) {
    bool waiting = false;
    for (auto& v : S.stunSrv) {
      if (v.answered || !v.addr.fam) continue;
      if (v.tries < BB_NET_STUN_TRIES) {
        if (v.tries == 0 || now - v.sent >= BB_NET_STUN_RETRY) bb_net_stun_send_(v, now);
        waiting = true;
      } else if (now - v.sent < BB_NET_STUN_RETRY) {
        waiting = true;
      }
    }
    if (waiting) return;
    bb_net_stun_judge_();
    for (auto& v : S.stunSrv) v.tries = 0;
    S.stunPhase = S.stunKeep >= 0 ? 2 : 0;
    S.stunNext = now + BB_NET_STUN_KEEP;
    return;
  }
  // Wachhalten: ein Server; antwortet er nicht, der naechste, der aufgeloest ist
  bb_NetStunSrv_& v = S.stunSrv[S.stunKeep];
  if (v.tries == 0) {
    if (now >= S.stunNext) bb_net_stun_send_(v, now);
  } else if (now - v.sent >= BB_NET_STUN_RETRY) {
    if (v.tries < BB_NET_STUN_TRIES) {
      bb_net_stun_send_(v, now);
    } else {
      if (!S.stunKeepWarned) bb_net_log_("STUN: no answer to the keep-alive, trying the next server");
      S.stunKeepWarned = true;
      v.tries = 0;
      const int n = static_cast<int>(S.stunSrv.size());
      for (int k = 1; k <= n; ++k) {
        const int i = (S.stunKeep + k) % n;
        if (S.stunSrv[i].addr.fam) { S.stunKeep = i; break; }
      }
      S.stunNext = now + BB_NET_STUN_RETRY;
    }
  }
}

// Ein Paket vom Spielsocket: true, wenn es STUN war (dann nicht weiter lesen).
// Unter dem Mutex.
inline bool bb_net_stun_packet_(bb_socket_t s, const bb_NetAddr_& from, const std::string& d, int64_t now) {
  auto& S = bb_net_;
  std::string tx;
  bb_NetAddr_ m;
  if (!bb_net_stun_parse_(d, tx, m)) return false;
  // Beitritt mit Hole Punching: Abbildung des Client-Sockets (Paket S3)
  if (s == S.sockC[0] && S.joining && S.joinStunOn && S.joinStun.tries > 0 && tx == S.joinStun.tx &&
      bb_net_same_addr_(from, S.joinStun.addr) && m.fam == 4 && !S.joinMap.fam) {
    S.joinMap = m;
    return true;
  }
  if (s != S.sockH[0] || !S.stunPhase) return true;
  for (size_t i = 0; i < S.stunSrv.size(); ++i) {
    bb_NetStunSrv_& v = S.stunSrv[i];
    if (v.tries == 0 || v.tx != tx || !bb_net_same_addr_(from, v.addr) || !m.fam) continue;
    if (S.stunPhase == 1) {
      if (!v.answered) { v.answered = true; v.mapped = m; }
    } else if (static_cast<int>(i) == S.stunKeep) {
      v.tries = 0;
      S.stunNext = now + BB_NET_STUN_KEEP;
      S.stunKeepWarned = false;
      if (!bb_net_same_addr_(m, S.stunMap)) {
        S.stunMap = m;
        bb_net_log_("STUN: the mapping of the game port changed");
      }
    }
    break;
  }
  return true;
}

// ============================================================
// Takt: Neusenden, Lebenszeichen, Zeitueberschreitungen, Suche
// ============================================================

// Ziele der Suche im LAN. Sie bleibt bei IPv4-Broadcast (NETWORK.md, IPv6
// Punkt 8). Mit BIND (Tests ueber 127.0.0.1 und ::1) fragt sie ohne
// Broadcast nur an den gebundenen Adressen.
inline std::vector<bb_NetAddr_> bb_net_discover_targets_() {
  std::vector<bb_NetAddr_> out;
  const int port = bb_net_port_();
  if (bb_net_bound_()) {
    for (const bb_NetAddr_& b : bb_net_.bind) {
      if (!b.fam) continue;
      bb_NetAddr_ a = b;
      a.port = port;
      out.push_back(a);
    }
    return out;
  }
  out.push_back(bb_net_addr4_(0x7F000001u, port));
  out.push_back(bb_net_addr4_(0xFFFFFFFFu, port));
  char name[256];
  if (gethostname(name, sizeof(name)) == 0) {
    addrinfo hints{}, *res = nullptr;
    hints.ai_family = AF_INET;
    if (getaddrinfo(name, nullptr, &hints, &res) == 0) {
      for (addrinfo* a = res; a; a = a->ai_next) {
        const uint32_t ip = ntohl(reinterpret_cast<sockaddr_in*>(a->ai_addr)->sin_addr.s_addr);
        if ((ip >> 24) != 127) out.push_back(bb_net_addr4_(ip | 0xFFu, port));   // /24 angenommen
      }
      freeaddrinfo(res);
    }
  }
  return out;
}

inline void bb_net_tick_(int64_t now) {
  auto& S = bb_net_;
  if (S.collecting && now - S.discLast >= 300) {
    S.discLast = now;
    bb_NetW_ w = bb_net_pkt_(BB_NK_DISCOVER);
    w.str(bb_net_app_());
    for (auto& a : bb_net_discover_targets_()) bb_net_sendto_(bb_net_sock_for_(a), a, w.b);
  }
  if (S.joining && S.joinStunOn) bb_net_stun_tick_(now);   // Hole Punching beim Beitritt (S3)
  if (S.joining && S.joinResult == 0 && now - S.joinLast >= 250) {
    S.joinLast = now;
    bb_NetW_ w = bb_net_pkt_(BB_NK_JOIN);
    w.str(bb_net_app_());
    w.str(S.joinName);
    w.u32(S.joinNonce);
    bb_net_put_addrs_(w, S.joinOwn);
    for (auto& a : S.joinAddrs) bb_net_sendto_(bb_net_sock_for_(a), a, w.b);
  }
  if (!S.started) return;
  bb_net_stun_tick_(now);
  if (S.migrating) {
    if (now - S.migrateStart > BB_NET_MIGRATE) {
      // Der Kandidat antwortet nicht: er ist wohl mit dem Host gegangen. Der
      // naechste in der Reihe uebernimmt; ist keiner mehr da, ist die Sitzung verloren.
      const int gone = S.candidate;
      bb_net_log_("migration: the new host did not answer, trying the next one");
      std::vector<int> ids;
      for (auto& [id, pl] : S.players)
        if (pl.machine == gone) ids.push_back(id);
      for (int id : ids) bb_net_player_left_(id);
      S.machines.erase(gone);
      int cand = 0, best = INT_MAX;
      for (auto& [id, mc] : S.machines)
        if (mc.order < best) { best = mc.order; cand = id; }
      if (cand == S.myMachine) {
        bb_net_become_host_(now);
      } else if (cand == 0) {
        bb_net_log_("session lost: no program left to take over");
        S.migrating = false;
        S.lost = true;
        S.pendingOut.clear();
        bb_net_event_(200, 0);
      } else {
        S.candidate = cand;
        S.migrateStart = now;
        S.migrateLast = 0;
      }
    } else if (now - S.migrateLast >= 250 && S.machines.count(S.candidate)) {
      S.migrateLast = now;
      const bb_NetMachine_& mc = S.machines[S.candidate];
      bb_NetW_ w = bb_net_pkt_(BB_NK_RESUME);
      w.u32(S.token);
      w.i32(S.myMachine);
      for (auto& a : mc.addrs) bb_net_sendto_(bb_net_sock_for_(a), a, w.b);   // alle Adressen, die erste Antwort gewinnt
    }
  }
  if (S.isHost && S.resumeDeadline && now > S.resumeDeadline) {
    S.resumeDeadline = 0;
    std::vector<int> gone;
    for (auto& [id, mc] : S.machines)
      if (id != S.myMachine && !S.peers.count(id)) gone.push_back(id);
    for (int id : gone) bb_net_remove_machine_(id, "did not come back after the migration");
  }
  std::vector<int> timedOut;
  for (auto& [mid, p] : S.peers) {
    if (now - p.lastRecv > BB_NET_TIMEOUT) { timedOut.push_back(mid); continue; }
    if (now - p.lastPing >= BB_NET_PING) {
      p.lastPing = now;
      bb_NetW_ w = bb_net_pkt_(BB_NK_PING);
      w.u32(static_cast<uint32_t>(now));
      bb_net_send_peer_(p, w.b);
    }
    // Rueckzug je Paket hoechstens bis zum Vierfachen der Wartezeit (mindestens
    // 200 ms, hoechstens 2 s). Bis 2026-11-24 verdoppelte jede Wiederholung bis
    // 2 s: bei 20 % Verlust in beide Richtungen brauchen einige Pakete 8 bis 10
    // Versuche und hielten als Nachzuegler die Zustellung in Reihenfolge
    // sekundenlang auf (10 000 Nachrichten: ueber 50 s, BUG-240).
    const int backoffCap = std::min(2000, std::max(200, 4 * bb_net_rto_(p)));
    for (auto& [seq, o] : p.unacked) {
      if (now - o.sent < o.rto) continue;
      bb_net_send_peer_(p, o.pkt);
      o.sent = now;
      o.rto = std::min(o.rto * 2, backoffCap);
      ++o.tries;
    }
    bb_net_pump_(p, now);
    for (auto it = p.unrel.begin(); it != p.unrel.end();)
      it = (now - it->second.start > 2000) ? p.unrel.erase(it) : std::next(it);
  }
  for (int mid : timedOut) {
    if (!S.peers.count(mid)) continue;
    if (S.isHost) bb_net_remove_machine_(mid, "timeout");
    else if (mid == S.hostMachine) bb_net_host_gone_(now, "timeout");
  }
}

inline void bb_net_thread_() {
  auto& S = bb_net_;
  std::string buf(65536, '\0');
  while (!S.quit) {
    bb_socket_t socks[4];
    {
      std::lock_guard<std::mutex> g(S.m);
      socks[0] = S.sockC[0];
      socks[1] = S.sockC[1];
      socks[2] = S.sockH[0];
      socks[3] = S.sockH[1];
    }
    fd_set rs;
    FD_ZERO(&rs);
    int maxfd = 0, nsock = 0;
    for (bb_socket_t s : socks) {
      if (s == BB_INVALID_SOCKET) continue;
      FD_SET(s, &rs);
      maxfd = std::max(maxfd, static_cast<int>(s));
      ++nsock;
    }
    if (nsock) {
      timeval tv{0, 5000};
      if (select(maxfd + 1, &rs, nullptr, nullptr, &tv) < 0) { bb_net_sleep_(5); FD_ZERO(&rs); }
    } else {
      bb_net_sleep_(5);
    }
    std::lock_guard<std::mutex> g(S.m);
    const int64_t now = bb_net_now_();
    for (bb_socket_t s : socks) {
      if (s == BB_INVALID_SOCKET || !FD_ISSET(s, &rs)) continue;
      if (s != S.sockC[0] && s != S.sockC[1] && s != S.sockH[0] && s != S.sockH[1]) continue;   // inzwischen geschlossen
      for (int i = 0; i < 4000; ++i) {
        sockaddr_storage from{};
        socklen_t fl = sizeof(from);
        const int n = recvfrom(s, &buf[0], static_cast<int>(buf.size()), 0,
                               reinterpret_cast<sockaddr*>(&from), &fl);
        if (n <= 0) break;
        const bb_NetAddr_ fa = bb_net_from_sa_(from);
        if (!bb_net_fw_allows_(fa)) continue;   // nachgebaute Firewall (Test)
        const std::string pkt(buf.data(), static_cast<size_t>(n));
        if (bb_net_stun_packet_(s, fa, pkt, now)) continue;   // Antwort eines STUN-Servers
        bb_net_on_packet_(s, fa, pkt, now);
      }
    }
    bb_net_tick_(now);
    for (auto& [mid, p] : S.peers) bb_net_flush_acks_(p);
  }
  S.threadDone = true;
}

// ============================================================
// Listen-Server (HTTP)
// ============================================================

inline std::string bb_net_urlenc_(const std::string& s) {
  static const char* hex = "0123456789ABCDEF";
  std::string o;
  for (unsigned char c : s) {
    if (std::isalnum(c) || c == '-' || c == '_' || c == '.' || c == '~') o += static_cast<char>(c);
    else { o += '%'; o += hex[c >> 4]; o += hex[c & 15]; }
  }
  return o;
}

// "http://host:port/pfad" zerlegen; false bei einem anderen Schema.
inline bool bb_net_url_split_(const std::string& url, std::string& hostport, std::string& host, std::string& port,
                              std::string& path) {
  if (url.compare(0, 7, "http://") != 0) return false;
  const size_t slash = url.find('/', 7);
  hostport = url.substr(7, slash == std::string::npos ? std::string::npos : slash - 7);
  path = slash == std::string::npos ? "/" : url.substr(slash);
  host = hostport;
  port = "80";
  size_t colon = hostport.rfind(':');
  if (!hostport.empty() && hostport[0] == '[') {   // http://[::1]:8080/
    const size_t close = hostport.find(']');
    if (close == std::string::npos) return false;
    host = hostport.substr(1, close - 1);
    if (colon < close) colon = std::string::npos;
  } else if (colon != std::string::npos) {
    host = hostport.substr(0, colon);
  }
  if (colon != std::string::npos) port = hostport.substr(colon + 1);
  return true;
}

// HTTP/1.0 ueber einen eigenen Socket, nur http://. Unter Windows nimmt
// bb_net_http_ WinHTTP, das auch https kann. Fuer UPnP im LAN immer diese
// Fassung: WinHTTP wuerde einen eingestellten Proxy nehmen.
inline std::string bb_net_http_plain_(bool post, const std::string& url, const std::string& body,
                                      int timeout, int& status,
                                      const char* ctype = "application/x-www-form-urlencoded",
                                      const std::string& extra = std::string()) {
  status = 0;
  std::string hostport, host, port, path;
  if (!bb_net_url_split_(url, hostport, host, port, path)) return std::string();
  addrinfo hints{}, *res = nullptr;
  hints.ai_family = AF_UNSPEC;
  hints.ai_socktype = SOCK_STREAM;
  if (getaddrinfo(host.c_str(), port.c_str(), &hints, &res) != 0 || !res) return std::string();
  bb_socket_t s = socket(res->ai_family, SOCK_STREAM, IPPROTO_TCP);
  std::string out;
  if (s != BB_INVALID_SOCKET) {
#ifdef _WIN32
    DWORD tv = static_cast<DWORD>(timeout);
#else
    timeval tv{timeout / 1000, (timeout % 1000) * 1000};
#endif
    setsockopt(s, SOL_SOCKET, SO_RCVTIMEO, reinterpret_cast<const char*>(&tv), sizeof(tv));
    setsockopt(s, SOL_SOCKET, SO_SNDTIMEO, reinterpret_cast<const char*>(&tv), sizeof(tv));
    if (connect(s, res->ai_addr, static_cast<int>(res->ai_addrlen)) == 0) {
      std::string req = std::string(post ? "POST " : "GET ") + path + " HTTP/1.0\r\nHost: " + hostport +
                        "\r\nUser-Agent: BLTZNXT\r\nConnection: close\r\n" + extra;
      if (post)
        req += std::string("Content-Type: ") + ctype + "\r\nContent-Length: " + std::to_string(body.size()) + "\r\n";
      req += "\r\n" + body;
      send(s, req.data(), static_cast<int>(req.size()), 0);
      char b[4096];
      int n;
      while ((n = recv(s, b, sizeof(b), 0)) > 0 && out.size() < (1u << 20)) out.append(b, n);
    }
    closesocket(s);
  }
  freeaddrinfo(res);
  const size_t sp = out.find(' '), hdrEnd = out.find("\r\n\r\n");
  if (sp == std::string::npos || hdrEnd == std::string::npos) return std::string();
  status = std::atoi(out.c_str() + sp + 1);
  std::string data = out.substr(hdrEnd + 4);
  // Manche Router antworten auch auf HTTP/1.0 in Stuecken.
  if (bb_net_lower_(out.substr(0, hdrEnd)).find("transfer-encoding: chunked") != std::string::npos) {
    std::string plain;
    size_t p = 0;
    while (p < data.size()) {
      const size_t eol = data.find("\r\n", p);
      if (eol == std::string::npos) break;
      const size_t n = std::strtoul(data.c_str() + p, nullptr, 16);
      if (n == 0 || eol + 2 + n > data.size()) break;
      plain.append(data, eol + 2, n);
      p = eol + 4 + n;
    }
    data.swap(plain);
  }
  return data;
}

#ifndef _WIN32
// https unter Linux ueber libcurl, erst zur Laufzeit geladen: ein Programm
// bekommt keine feste Abhaengigkeit, libcurl.so.4 liegt auf praktisch jedem
// System. Die Zahlen sind die stabilen Werte aus curl.h. Wie WinHTTP folgt es
// Umleitungen und nimmt einen eingestellten Proxy (http_proxy/https_proxy).
struct bb_net_curl_api_ {
  bool ok = false;
  int   (*global_init)(long) = nullptr;
  void* (*easy_init)() = nullptr;
  int   (*easy_setopt)(void*, int, ...) = nullptr;
  int   (*easy_perform)(void*) = nullptr;
  int   (*easy_getinfo)(void*, int, ...) = nullptr;
  void  (*easy_cleanup)(void*) = nullptr;
};
inline bb_net_curl_api_& bb_net_curl_() {
  static bb_net_curl_api_ api = [] {
    bb_net_curl_api_ a;
    void* lib = dlopen("libcurl.so.4", RTLD_LAZY | RTLD_LOCAL);
    if (!lib) lib = dlopen("libcurl-gnutls.so.4", RTLD_LAZY | RTLD_LOCAL);
    if (!lib) return a;
    auto sym = [lib](auto& fn, const char* n) {
      fn = reinterpret_cast<std::remove_reference_t<decltype(fn)>>(dlsym(lib, n));
      return fn != nullptr;
    };
    a.ok = sym(a.global_init, "curl_global_init") && sym(a.easy_init, "curl_easy_init") &&
           sym(a.easy_setopt, "curl_easy_setopt") && sym(a.easy_perform, "curl_easy_perform") &&
           sym(a.easy_getinfo, "curl_easy_getinfo") && sym(a.easy_cleanup, "curl_easy_cleanup");
    if (a.ok && a.global_init(3 /* CURL_GLOBAL_DEFAULT */) != 0) a.ok = false;
    return a;
  }();
  return api;
}

inline size_t bb_net_curl_write_(char* p, size_t sz, size_t n, void* user) {
  std::string& out = *static_cast<std::string*>(user);
  if (out.size() >= (1u << 20)) return 0;   // wie WinHTTP: hoechstens 1 MB
  out.append(p, sz * n);
  return sz * n;
}

// false: libcurl fehlt
inline bool bb_net_http_curl_(bool post, const std::string& url, const std::string& body, int timeout,
                              int& status, std::string& out) {
  status = 0;
  bb_net_curl_api_& c = bb_net_curl_();
  if (!c.ok) return false;
  void* h = c.easy_init();
  if (!h) return true;
  c.easy_setopt(h, 10002 /* URL */, url.c_str());
  c.easy_setopt(h, 10018 /* USERAGENT */, "BLTZNXT");
  c.easy_setopt(h, 99 /* NOSIGNAL */, 1L);
  c.easy_setopt(h, 52 /* FOLLOWLOCATION */, 1L);
  c.easy_setopt(h, 155 /* TIMEOUT_MS */, static_cast<long>(timeout) * 2);
  c.easy_setopt(h, 156 /* CONNECTTIMEOUT_MS */, static_cast<long>(timeout));
  c.easy_setopt(h, 20011 /* WRITEFUNCTION */, &bb_net_curl_write_);
  c.easy_setopt(h, 10001 /* WRITEDATA */, static_cast<void*>(&out));
  if (post) {
    // POSTFIELDS sendet application/x-www-form-urlencoded wie WinHTTP hier
    c.easy_setopt(h, 47 /* POST */, 1L);
    c.easy_setopt(h, 60 /* POSTFIELDSIZE */, static_cast<long>(body.size()));
    c.easy_setopt(h, 10015 /* POSTFIELDS */, body.c_str());
  }
  if (c.easy_perform(h) == 0) {
    long code = 0;
    c.easy_getinfo(h, 0x200000 + 2 /* RESPONSE_CODE */, &code);
    status = static_cast<int>(code);
  } else {
    out.clear();
  }
  c.easy_cleanup(h);
  return true;
}
#endif

inline std::string bb_net_http_(bool post, const std::string& url, const std::string& body, int timeout,
                                int& status) {
#ifdef _WIN32
  status = 0;
  std::string out;
  const std::wstring wurl(url.begin(), url.end());
  wchar_t host[256], path[2048], extra[2048];
  URL_COMPONENTS uc{};
  uc.dwStructSize = sizeof(uc);
  uc.lpszHostName = host;  uc.dwHostNameLength = 256;
  uc.lpszUrlPath = path;   uc.dwUrlPathLength = 2048;
  uc.lpszExtraInfo = extra; uc.dwExtraInfoLength = 2048;
  if (!WinHttpCrackUrl(wurl.c_str(), 0, 0, &uc)) return out;
  HINTERNET ses = WinHttpOpen(L"BLTZNXT", WINHTTP_ACCESS_TYPE_DEFAULT_PROXY, WINHTTP_NO_PROXY_NAME,
                              WINHTTP_NO_PROXY_BYPASS, 0);
  if (!ses) return out;
  WinHttpSetTimeouts(ses, timeout, timeout, timeout, timeout);
  HINTERNET con = WinHttpConnect(ses, host, uc.nPort, 0);
  const std::wstring p = std::wstring(path, uc.dwUrlPathLength) + std::wstring(extra, uc.dwExtraInfoLength);
  HINTERNET req = con ? WinHttpOpenRequest(con, post ? L"POST" : L"GET", p.c_str(), nullptr,
                                           WINHTTP_NO_REFERER, WINHTTP_DEFAULT_ACCEPT_TYPES,
                                           uc.nScheme == INTERNET_SCHEME_HTTPS ? WINHTTP_FLAG_SECURE : 0)
                      : nullptr;
  if (req) {
    const wchar_t* hdr = L"Content-Type: application/x-www-form-urlencoded\r\n";
    const DWORD n = static_cast<DWORD>(body.size());
    BOOL ok = WinHttpSendRequest(req, post ? hdr : WINHTTP_NO_ADDITIONAL_HEADERS, post ? static_cast<DWORD>(-1) : 0,
                                 post ? const_cast<char*>(body.data()) : WINHTTP_NO_REQUEST_DATA,
                                 post ? n : 0, post ? n : 0, 0) &&
              WinHttpReceiveResponse(req, nullptr);
    if (ok) {
      DWORD code = 0, sz = sizeof(code);
      WinHttpQueryHeaders(req, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER, WINHTTP_HEADER_NAME_BY_INDEX,
                          &code, &sz, WINHTTP_NO_HEADER_INDEX);
      status = static_cast<int>(code);
      DWORD avail = 0;
      while (WinHttpQueryDataAvailable(req, &avail) && avail && out.size() < (1u << 20)) {
        std::string chunk(avail, '\0');
        DWORD got = 0;
        if (!WinHttpReadData(req, &chunk[0], avail, &got) || !got) break;
        out.append(chunk.data(), got);
      }
    }
    WinHttpCloseHandle(req);
  }
  if (con) WinHttpCloseHandle(con);
  WinHttpCloseHandle(ses);
  return out;
#else
  if (url.compare(0, 8, "https://") == 0) {
    std::string out;
    if (bb_net_http_curl_(post, url, body, timeout, status, out)) return out;
    std::cerr << "Net list server: https needs libcurl (libcurl.so.4): " << url << "\n";
    status = 0;
    return std::string();
  }
  return bb_net_http_plain_(post, url, body, timeout, status);
#endif
}

inline std::string bb_net_server_url_(const std::string& base, const std::string& query) {
  return base + (base.find('?') == std::string::npos ? "?" : "&") + query;
}

// Haelt den Eintrag beim Listen-Server: anmelden, alle 30 s ein Lebenszeichen.
// Endet, sobald regGen weiterzaehlt (StopNetGame, neue Anmeldung, Ende).
inline constexpr int BB_NET_KNOCK_POLL = 3000;   // so oft fragt der Host nach Klopfern (Entscheidung 2)

// Antwort auf a=knocks: "ok", dann je Klopfer "addr<TAB>port". Jedem Klopfer
// schickt der Host vom Spielport derselben Familie ein paar KNOCK-Pakete;
// damit laesst die Firewall seines Routers (IPv6) bzw. sein NAT (IPv4, die
// Abbildung des Clients aus STUN: Hole Punching) die Antworten dieser Adresse
// durch. Ohne Mutex aufrufen.
inline void bb_net_knock_back_(int gen, const std::string& resp) {
  auto& S = bb_net_;
  int answered = 0;
  size_t pos = resp.find('\n');
  while (pos != std::string::npos && pos + 1 < resp.size()) {
    const size_t e = resp.find('\n', pos + 1);
    std::string line = resp.substr(pos + 1, e == std::string::npos ? std::string::npos : e - pos - 1);
    pos = e;
    if (!line.empty() && line.back() == '\r') line.pop_back();
    const size_t tab = line.find('\t');
    bb_NetAddr_ a;
    if (tab == std::string::npos || !bb_net_parse_ip_(line.substr(0, tab), a)) continue;
    a.port = std::atoi(line.c_str() + tab + 1);
    if (a.port <= 0 || a.port > 65535) continue;
    {
      std::lock_guard<std::mutex> g(S.m);
      if (S.regGen != gen) break;
      const bb_socket_t hs = S.sockH[bb_net_fi_(a.fam)];
      if (hs == BB_INVALID_SOCKET) continue;
      const std::string pkt = bb_net_pkt_(BB_NK_KNOCK).b;
      for (int i = 0; i < 3; ++i) bb_net_sendto_(hs, a, pkt);
    }
    ++answered;
  }
  if (answered) bb_net_log_("list server: answered " + std::to_string(answered) + " knock(s)");
}

inline void bb_net_reg_run_(int gen, std::string url, std::string body) {
  auto& S = bb_net_;
  std::string key, sentMap;   // sentMap: zuletzt gemeldete Abbildung (map4=)
  int64_t next = 0, nextKnock = 0;
  bool warned = false;
  while (!S.quit && S.regGen == gen) {
    // Die Abbildung aus STUN kommt erst nach der Anmeldung; neu oder geaendert
    // meldet der Host sie sofort mit einem Lebenszeichen (NETWORK.md, "IPv4
    // durch NAT", Punkt 5)
    std::string map;
    bool v6 = false;
    {
      std::lock_guard<std::mutex> g(S.m);
      if (S.stunMap.fam == 4) map = bb_net_addr_text_(S.stunMap);
      v6 = S.sockH[1] != BB_INVALID_SOCKET;
    }
    if (!key.empty() && map != sentMap && !map.empty()) next = 0;
    const int64_t now = bb_net_now_();
    if (now >= next) {
      int status = 0, players = 0;
      {
        std::lock_guard<std::mutex> g(S.m);
        players = static_cast<int>(S.players.size());
      }
      const std::string mapArg = map.empty() ? "" : "&map4=" + bb_net_urlenc_(map);
      std::string resp;
      if (key.empty()) {
        resp = bb_net_trim_(bb_net_http_(true, url, "a=host&" + body + "&players=" + std::to_string(players) + mapArg,
                                         5000, status));
        if (status == 200 && resp.compare(0, 3, "ok ") == 0) {
          key = bb_net_trim_(resp.substr(3));
          bb_net_log_(std::string("list server: registered, ") +
                      (body.find("&ip6=") != std::string::npos ? "IPv6 address reported" : "no IPv6 address to report"));
          if (!map.empty()) bb_net_log_("list server: public IPv4 mapping reported");
          sentMap = map;
          std::lock_guard<std::mutex> g(S.m);
          if (S.regGen == gen) { S.regKey = key; S.regUrl = url; }
        } else if (!warned) {
          warned = true;
          bb_net_log_("list server: registration failed (HTTP " + std::to_string(status) + ")");
          std::cerr << "Net list server: registration failed (" << url << ", status " << status << "): "
                    << resp.substr(0, 80) << "\n";
        }
      } else {
        resp = bb_net_trim_(bb_net_http_(true, url, "a=beat&key=" + bb_net_urlenc_(key) + "&players=" +
                                                        std::to_string(players) + mapArg, 5000, status));
        if (resp.compare(0, 3, "err") == 0) {   // abgelaufen: neu anmelden
          key.clear();
          bb_net_log_("list server: the entry expired, registering again");
        } else if (status == 200 && map != sentMap) {
          bb_net_log_("list server: public IPv4 mapping reported");
          sentMap = map;
        }
      }
      next = bb_net_now_() + (key.empty() ? 10000 : 30000);
      nextKnock = bb_net_now_() + BB_NET_KNOCK_POLL;
    }
    // Klopfer abfragen (NETWORK.md, IPv6 Punkt 7a), mit einem IPv6-Spielport
    // oder einer Abbildung des IPv4-Spielports (Hole Punching)
    if (!key.empty() && (v6 || !map.empty()) && bb_net_now_() >= nextKnock) {
      int status = 0;
      const std::string resp = bb_net_http_(true, url, "a=knocks&key=" + bb_net_urlenc_(key), 5000, status);
      if (resp.compare(0, 3, "err") == 0) {
        key.clear();   // abgelaufen: neu anmelden
        next = 0;
        bb_net_log_("list server: the entry expired, registering again");
      } else if (status == 200 && resp.compare(0, 2, "ok") == 0) {
        bb_net_knock_back_(gen, resp);
      }
      nextKnock = bb_net_now_() + BB_NET_KNOCK_POLL;
    }
    bb_net_sleep_(50);
  }
}

// unter dem Mutex aufrufen
inline void bb_net_reg_start_() {
  auto& S = bb_net_;
  const int gen = ++S.regGen;
  S.regKey.clear();
  const std::string url = bb_net_server_();
  if (url.empty() || !S.isHost) return;
  const int hp = bb_net_pair_port_(S.sockH), port = hp ? hp : bb_net_pair_port_(S.sockC);
  std::string body = "app=" + bb_net_urlenc_(bb_net_app_()) + "&name=" + bb_net_urlenc_(S.gameName) +
                     "&port=" + std::to_string(port) + "&v=" + std::to_string(BB_NET_VERSION) +
                     "&token=" + std::to_string(S.token);
  // Ein Listen-Server nur mit IPv4 sieht die IPv6-Adresse nie: selbst nennen
  // (NETWORK.md, IPv6 Punkt 4). Er nimmt nur eine globale an.
  for (auto& a : bb_net_own_addrs_())
    if (a.fam == 6) body += "&ip6=" + bb_net_urlenc_(bb_net_ip_text_(a));
  std::thread(bb_net_reg_run_, gen, url, body).detach();
}

// Meldet den Eintrag ab; aus dem Hauptthread, ohne Mutex.
inline void bb_net_reg_stop_() {
  std::string key, url;
  {
    std::lock_guard<std::mutex> g(bb_net_.m);
    ++bb_net_.regGen;
    key.swap(bb_net_.regKey);
    url = bb_net_.regUrl;
  }
  if (key.empty()) return;
  int status = 0;
  bb_net_http_(true, url, "a=bye&key=" + bb_net_urlenc_(key), 1500, status);
}

inline std::vector<bb_NetOffer_> bb_net_server_list_(int timeout) {
  std::vector<bb_NetOffer_> out;
  const std::string base = bb_net_server_();
  if (base.empty()) return out;
  int status = 0;
  const std::string url = bb_net_server_url_(base, "a=list&app=" + bb_net_urlenc_(bb_net_app_()) +
                                                       "&v=" + std::to_string(BB_NET_VERSION));
  const std::string resp = bb_net_http_(false, url, "", std::max(timeout, 1000), status);
  bb_net_.serverStatus = status;
  if (status != 200) {
    std::cerr << "Net list server: no list from " << base << " (status " << status << ")\n";
    bb_net_log_("list server: no list (HTTP " + std::to_string(status) + (status ? ")" : ", no answer)"));
    return out;
  }
  size_t pos = 0;
  while (pos < resp.size()) {
    size_t e = resp.find('\n', pos);
    if (e == std::string::npos) e = resp.size();
    std::string line = resp.substr(pos, e - pos);
    pos = e + 1;
    if (!line.empty() && line.back() == '\r') line.pop_back();
    std::vector<std::string> f;
    size_t a = 0;
    for (;;) {
      const size_t t = line.find('\t', a);
      f.push_back(line.substr(a, t == std::string::npos ? std::string::npos : t - a));
      if (t == std::string::npos) break;
      a = t + 1;
    }
    if (f.size() < 4) continue;
    // Feld 2 IPv4, Feld 6 IPv6; je eines darf leer sein. Die Reihenfolge
    // (bevorzugte vorn) setzt bb_net_prefer_.
    bb_NetOffer_ o;
    const int port = std::atoi(f[2].c_str());
    for (size_t k : {size_t(1), size_t(5)}) {
      bb_NetAddr_ ip;
      if (k < f.size() && bb_net_parse_ip_(f[k], ip)) {
        ip.port = port;
        o.addrs.push_back(ip);
      }
    }
    if (o.addrs.empty() || port <= 0 || port > 65535) continue;
    o.addr = o.addrs[0];
    o.name = f[0];
    o.players = std::atoi(f[3].c_str());
    o.token = f.size() > 4 ? static_cast<uint32_t>(std::strtoul(f[4].c_str(), nullptr, 10)) : 0;
    o.lan = 0;
    // Feld 7: Abbildung des Spielports hinter dem NAT des Hosts ("ip:port", STUN)
    if (f.size() > 6 && !f[6].empty()) {
      const size_t colon = f[6].rfind(':');
      bb_NetAddr_ m;
      if (colon != std::string::npos && bb_net_parse_ip_(f[6].substr(0, colon), m) && m.fam == 4) {
        m.port = std::atoi(f[6].c_str() + colon + 1);
        if (m.port > 0 && m.port <= 65535) o.map4 = m;
      }
    }
    out.push_back(o);
  }
  int with4 = 0, with6 = 0, withMap = 0;
  for (auto& o : out) {
    for (auto& a : o.addrs) (a.fam == 6 ? with6 : with4) += 1;
    withMap += o.map4.fam ? 1 : 0;
  }
  bb_net_log_("list server: " + std::to_string(out.size()) + " game(s), " + std::to_string(with4) + " with IPv4, " +
              std::to_string(with6) + " with IPv6" +
              (withMap ? ", " + std::to_string(withMap) + " with a public IPv4 mapping" : std::string()));
  return out;
}

// ============================================================
// UPnP: der Router leitet den Spielport weiter
// ============================================================
//
// Beim Hosten bittet ein eigener Thread den Router (Internet Gateway Device)
// um eine Weiterleitung des UDP-Spielports auf diesen Rechner: SSDP-Suche im
// LAN, Geraetebeschreibung holen, AddPortMapping per SOAP. Die Leihfrist ist
// eine Stunde und wird nach der halben Zeit erneuert; Router, die nur
// dauerhafte Weiterleitungen kennen (Fehler 725), bekommen eine dauerhafte.
// StopNetGame gibt die Weiterleitung mit DeletePortMapping zurueck.

inline constexpr int BB_NET_LEASE = 3600;

inline bool bb_net_resolve_(const std::string& text, bb_NetAddr_& out, int want_fam = 0);

// Inhalt des ersten <tag>...</tag> ab from, auch mit Namensraum (<u:tag>).
inline std::string bb_net_xml_(const std::string& x, const std::string& tag, size_t from = 0) {
  size_t p = from;
  while ((p = x.find(tag + ">", p)) != std::string::npos) {
    if (p > 0 && (x[p - 1] == '<' || x[p - 1] == ':')) {
      size_t lt = p - 1;
      while (lt > 0 && x[lt] != '<') --lt;
      if (x[lt] == '<' && x[lt + 1] != '/') {
        const size_t a = p + tag.size() + 1, e = x.find('<', a);
        return bb_net_trim_(x.substr(a, e == std::string::npos ? std::string::npos : e - a));
      }
    }
    p += tag.size();
  }
  return std::string();
}

inline std::string bb_net_xml_esc_(const std::string& s) {
  std::string o;
  for (char c : s) {
    if (c == '&') o += "&amp;";
    else if (c == '<') o += "&lt;";
    else if (c == '>') o += "&gt;";
    else o += c;
  }
  return o;
}

// SSDP-Suche nach dem Router; die LOCATION-Adressen der Antworten.
inline std::vector<std::string> bb_net_ssdp_(int timeout) {
  std::vector<std::string> out;
  bb_socket_t s = socket(AF_INET, SOCK_DGRAM, IPPROTO_UDP);
  if (s == BB_INVALID_SOCKET) return out;
#ifdef _WIN32
  DWORD tv = 100;
#else
  timeval tv{0, 100000};
#endif
  setsockopt(s, SOL_SOCKET, SO_RCVTIMEO, reinterpret_cast<const char*>(&tv), sizeof(tv));
  const bb_NetAddr_ to = bb_net_addr4_(0xEFFFFFFAu, 1900);   // 239.255.255.250
  static const char* types[] = {"urn:schemas-upnp-org:device:InternetGatewayDevice:1",
                                "urn:schemas-upnp-org:device:InternetGatewayDevice:2",
                                "urn:schemas-upnp-org:service:WANIPConnection:1",
                                "urn:schemas-upnp-org:service:WANPPPConnection:1"};
  for (const char* st : types) {
    const std::string q = std::string("M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\n"
                                      "MAN: \"ssdp:discover\"\r\nMX: 2\r\nST: ") + st + "\r\n\r\n";
    bb_net_sendto_(s, to, q);
  }
  const int64_t start = bb_net_now_();
  int64_t end = start + timeout;
  char b[2048];
  while (bb_net_now_() < end) {
    const int n = recv(s, b, sizeof(b) - 1, 0);
    if (n <= 0) continue;
    const std::string r(b, n), low = bb_net_lower_(r);
    const size_t l = low.find("\nlocation:");
    if (l == std::string::npos) continue;
    const size_t e = r.find('\r', l + 10);
    const std::string loc = bb_net_trim_(r.substr(l + 10, e == std::string::npos ? std::string::npos : e - l - 10));
    if (std::find(out.begin(), out.end(), loc) == out.end()) out.push_back(loc);
    end = std::min(end, bb_net_now_() + 300);   // weitere Antworten kommen fast gleichzeitig
  }
  closesocket(s);
  return out;
}

struct bb_NetIgd_ { std::string ctl, svc; };

// Geraetebeschreibung lesen: Steuer-URL des Dienstes WANIPConnection (vor WANPPPConnection).
inline bool bb_net_igd_(const std::string& loc, bb_NetIgd_& out) {
  int status = 0;
  const std::string x = bb_net_http_plain_(false, loc, "", 3000, status);
  if (status != 200) return false;
  std::string hostport, host, port, path;
  std::string base = bb_net_xml_(x, "URLBase");
  if (!bb_net_url_split_(base, hostport, host, port, path) && !bb_net_url_split_(loc, hostport, host, port, path))
    return false;
  size_t p = 0;
  while ((p = x.find("<serviceType>", p)) != std::string::npos) {
    const std::string type = bb_net_xml_(x, "serviceType", p);
    const size_t next = x.find("<serviceType>", p + 13);
    std::string ctl = bb_net_xml_(x.substr(0, next), "controlURL", p);
    p += 13;
    const bool ip = type.find(":WANIPConnection:") != std::string::npos;
    if (ctl.empty() || (!ip && type.find(":WANPPPConnection:") == std::string::npos)) continue;
    if (!ip && !out.ctl.empty()) continue;
    if (ctl.compare(0, 7, "http://") != 0) ctl = "http://" + hostport + (ctl[0] == '/' ? "" : "/") + ctl;
    out.ctl = ctl;
    out.svc = type;
    if (ip) break;
  }
  return !out.ctl.empty();
}

inline std::string bb_net_soap_(const bb_NetIgd_& d, const std::string& action, const std::string& args,
                                int timeout, int& status) {
  const std::string body =
      "<?xml version=\"1.0\"?>\r\n<s:Envelope xmlns:s=\"http://schemas.xmlsoap.org/soap/envelope/\" "
      "s:encodingStyle=\"http://schemas.xmlsoap.org/soap/encoding/\"><s:Body><u:" + action + " xmlns:u=\"" + d.svc +
      "\">" + args + "</u:" + action + "></s:Body></s:Envelope>\r\n";
  return bb_net_http_plain_(true, d.ctl, body, timeout, status, "text/xml; charset=\"utf-8\"",
                            "SOAPAction: \"" + d.svc + "#" + action + "\"\r\n");
}

// Eigene Adresse, ueber die dieser Rechner den Router erreicht.
inline std::string bb_net_local_ip_for_(const std::string& url) {
  std::string hostport, host, port, path;
  bb_NetAddr_ a;
  if (!bb_net_url_split_(url, hostport, host, port, path) ||
      !bb_net_resolve_((host.find(':') != std::string::npos ? "[" + host + "]" : host) + ":" + port, a, 4))
    return "";   // die Weiterleitung von UPnP gibt es nur fuer IPv4
  bb_socket_t s = socket(AF_INET, SOCK_DGRAM, IPPROTO_UDP);
  if (s == BB_INVALID_SOCKET) return "";
  sockaddr_storage to, me{};
  const socklen_t tn = bb_net_to_sa_(a, to);
  socklen_t n = sizeof(me);
  const bool ok = connect(s, reinterpret_cast<sockaddr*>(&to), tn) == 0 &&
                  getsockname(s, reinterpret_cast<sockaddr*>(&me), &n) == 0;
  closesocket(s);
  return ok ? bb_net_ip_text_(bb_net_from_sa_(me)) : "";
}

// 0 bei Erfolg, sonst der UPnP-Fehlercode (-1 ohne Antwort).
inline int bb_net_upnp_add_(const bb_NetIgd_& d, int port, const std::string& ip, const std::string& desc, int lease) {
  const std::string p = std::to_string(port);
  int status = 0;
  const std::string r = bb_net_soap_(d, "AddPortMapping",
      "<NewRemoteHost></NewRemoteHost><NewExternalPort>" + p + "</NewExternalPort><NewProtocol>UDP</NewProtocol>"
      "<NewInternalPort>" + p + "</NewInternalPort><NewInternalClient>" + ip + "</NewInternalClient>"
      "<NewEnabled>1</NewEnabled><NewPortMappingDescription>" + bb_net_xml_esc_(desc) +
      "</NewPortMappingDescription><NewLeaseDuration>" + std::to_string(lease) + "</NewLeaseDuration>",
      3000, status);
  if (status == 200) return 0;
  const std::string code = bb_net_xml_(r, "errorCode");
  return code.empty() ? -1 : std::atoi(code.c_str());
}

inline void bb_net_upnp_del_(const bb_NetIgd_& d, int port, int timeout) {
  int status = 0;
  bb_net_soap_(d, "DeletePortMapping",
               "<NewRemoteHost></NewRemoteHost><NewExternalPort>" + std::to_string(port) +
                   "</NewExternalPort><NewProtocol>UDP</NewProtocol>",
               timeout, status);
}

// Private Bereiche und Carrier-NAT (100.64.0.0/10): von dort ist der Router selbst nicht erreichbar.
inline bool bb_net_ip_public_(const std::string& text) {
  in_addr a{};
  if (inet_pton(AF_INET, text.c_str(), &a) != 1) return true;   // unbekannt: nicht warnen
  const uint32_t ip = ntohl(a.s_addr);
  return !((ip >> 24) == 10 || (ip >> 24) == 127 || (ip >> 24) == 0 || (ip >> 20) == 0xAC1 ||
           (ip >> 16) == 0xC0A8 || (ip >> 22) == (0x6440 >> 6) || (ip >> 16) == 0xA9FE);
}

inline void bb_net_upnp_run_(int gen, int port, std::string fixed, std::string desc) {
  auto& S = bb_net_;
  auto alive = [&] { return !S.quit && S.upnpGen == gen; };
  auto fail = [&](const std::string& why) {
    std::lock_guard<std::mutex> g(S.m);
    if (S.upnpGen != gen) return;
    S.upnpState = 0;
    std::cerr << "Net UPnP: " << why << "; to host over the Internet, forward UDP port " << port
              << " to this computer by hand\n";
    bb_net_log_("UPnP: " + why);
  };
  std::vector<std::string> locs;
  if (!fixed.empty()) locs.push_back(fixed);
  else locs = bb_net_ssdp_(2500);
  bb_NetIgd_ d;
  bool found = false;
  for (auto& l : locs)
    if (alive() && (found = bb_net_igd_(l, d))) break;
  if (!alive()) return;
  if (!found) {
    fail(locs.empty() ? "no router answered" : "the router offers no port forwarding");
    return;
  }
  const std::string ip = bb_net_local_ip_for_(d.ctl);
  int lease = BB_NET_LEASE;
  int err = bb_net_upnp_add_(d, port, ip, desc, lease);
  if (err == 725) err = bb_net_upnp_add_(d, port, ip, desc, lease = 0);
  if (err != 0) {
    if (err == 718) fail("the router already forwards UDP port " + std::to_string(port) + " to another computer");
    else if (err == 606 || err == 401) fail("the router does not allow programs to change its settings (UPnP)");
    else if (err < 0) fail("the router did not answer");
    else fail("the router refused the forwarding (error " + std::to_string(err) + ")");
    return;
  }
  int status = 0;
  const std::string ext = bb_net_xml_(bb_net_soap_(d, "GetExternalIPAddress", "", 3000, status), "NewExternalIPAddress");
  const bool pub = ext.empty() || bb_net_ip_public_(ext);
  {
    bb_NetAddr_ ea;
    bb_net_log_("UPnP: the router forwards the game port; the router's own address: " +
                (bb_net_parse_ip_(ext, ea) ? bb_net_class_(ea) : std::string("unknown")));
  }
  {
    std::lock_guard<std::mutex> g(S.m);
    if (S.upnpGen == gen) {
      S.upnpState = pub ? 1 : 0;
      S.upnpCtl = d.ctl;
      S.upnpSvc = d.svc;
      S.upnpPort = port;
    }
  }
  if (!alive()) { bb_net_upnp_del_(d, port, 1500); return; }   // StopNetGame kam waehrenddessen
  if (!pub)
    std::cerr << "Net UPnP: the router forwards UDP port " << port << ", but its own address " << ext
              << " is not public (carrier NAT); others cannot join over the Internet\n";
  int64_t next = lease ? bb_net_now_() + lease * 500LL : INT64_MAX;
  while (alive()) {
    if (bb_net_now_() >= next) {
      bb_net_upnp_add_(d, port, ip, desc, lease);
      if (!alive()) bb_net_upnp_del_(d, port, 1500);
      next = bb_net_now_() + lease * 500LL;
    }
    bb_net_sleep_(50);
  }
}

inline bool bb_net_upnp_on_() {
  auto& S = bb_net_;
  if (!S.upnpUrl.empty()) return true;
  if ((S.extUpnp >= 0 ? S.extUpnp : S.codeUpnp) == 0) return false;
  // Tests an 127.0.0.1 oder ::1: kein Router im Spiel; UPnP leitet nur IPv4 weiter
  return !bb_net_bound_() || (S.bind[0].fam && !bb_net_loopback_(S.bind[0]));
}

// unter dem Mutex aufrufen; beim Hosten und nach einer Migration
inline void bb_net_upnp_start_() {
  auto& S = bb_net_;
  const int gen = ++S.upnpGen;
  S.upnpState = 0;
  S.upnpCtl.clear();
  if (!S.isHost || !bb_net_upnp_on_() || S.sockH[0] == BB_INVALID_SOCKET) return;
  S.upnpState = -1;
  std::thread(bb_net_upnp_run_, gen, bb_net_sock_port_(S.sockH[0]), S.upnpUrl, "BLTZNXT " + S.gameName).detach();
}

// Gibt die Weiterleitung zurueck; aus dem Hauptthread, ohne Mutex.
inline void bb_net_upnp_stop_() {
  bb_NetIgd_ d;
  int port = 0;
  {
    std::lock_guard<std::mutex> g(bb_net_.m);
    ++bb_net_.upnpGen;
    bb_net_.upnpState = 0;
    d.ctl.swap(bb_net_.upnpCtl);
    d.svc = bb_net_.upnpSvc;
    port = bb_net_.upnpPort;
  }
  if (!d.ctl.empty()) bb_net_upnp_del_(d, port, 1500);
}

// ============================================================
// Start, Ende
// ============================================================

inline void bb_net_quit_();

// Was dieser Rechner hat, einmal je Log: Sockets, Adressklassen, Einstellungen.
inline void bb_net_log_env_() {
  auto& S = bb_net_;
  if (!bb_net_logging_() || S.envLogged || !S.inited) return;
  S.envLogged = true;
  bb_net_log_(std::string("client sockets: IPv4 ") + (S.sockC[0] != BB_INVALID_SOCKET ? "yes" : "no") + ", IPv6 " +
              (S.sockC[1] != BB_INVALID_SOCKET ? "yes" : "no") + (bb_net_bound_() ? " (bound by BIND)" : ""));
  std::string own;
  for (int fam : {4, 6}) {
    bb_NetAddr_ a;
    if (S.sockC[bb_net_fi_(fam)] != BB_INVALID_SOCKET)
      a = S.bind[bb_net_fi_(fam)].fam ? S.bind[bb_net_fi_(fam)] : bb_net_outgoing_ip_(fam);
    if (!a.fam) a.fam = fam, a.ip[0] = 0;
    own += (own.empty() ? "" : ", ") + (a.fam && std::any_of(a.ip, a.ip + 16, [](unsigned char c) { return c; })
                                            ? bb_net_class_(a)
                                            : std::string(bb_net_fam_name_(fam)) + " none");
  }
  bb_net_log_("this computer: " + own);
  bb_net_log_(std::string("settings when the log opened: LAN search ") + (S.lan ? "on" : "off") + ", UPnP " +
              (bb_net_upnp_on_() ? "on" : "off"));
}

inline bool bb_net_init_() {
  auto& S = bb_net_;
  if (S.inited) return bb_net_have_client_();
  S.inited = true;
  if (!bb_sockets_ready_()) return false;
  bb_net_read_settings_();
  // Je Familie ein Client-Socket; fehlt IPv6 im System, geht es mit IPv4 allein.
  S.sockC[0] = bb_net_open_socket_(4, 0);
  S.sockC[1] = bb_net_open_socket_(6, 0);
  if (!bb_net_have_client_()) {
    std::cerr << "Net: cannot open a UDP socket\n";
    return false;
  }
  std::thread(bb_net_thread_).detach();
  std::atexit(bb_net_quit_);
  bb_net_log_env_();
  return true;
}

inline void bb_net_clear_session_() {
  auto& S = bb_net_;
  S.started = false;
  S.isHost = S.lost = S.migrating = S.joining = false;
  S.myMachine = S.hostMachine = S.localCounter = 0;
  S.resumeDeadline = 0;
  S.token = 0;
  S.gameName.clear();
  S.peers.clear();
  S.machines.clear();
  S.players.clear();
  S.goneNames.clear();
  S.queue.clear();
  S.queueBytes = 0;
  S.cur = bb_NetMsg_();
  S.pendingOut.clear();
  S.joinNonces.clear();
  ++S.stunGen;
  S.stunPhase = 0;
  S.stunSrv.clear();
  S.stunMap = bb_NetAddr_();
  bb_net_close_pair_(S.sockH);
}

// Verlaesst das Spiel: offene zuverlaessige Nachrichten bis zu flush_ms noch
// zustellen, dann BYE an alle.
inline void bb_net_stop_(int flush_ms) {
  auto& S = bb_net_;
  bb_net_log_("game stopped");
  const int64_t end = bb_net_now_() + flush_ms;
  while (bb_net_now_() < end) {
    {
      std::lock_guard<std::mutex> g(S.m);
      bool idle = true;
      for (auto& [mid, p] : S.peers)
        if (!p.unacked.empty() || !p.waiting.empty()) idle = false;
      if (idle) break;
    }
    bb_net_sleep_(5);
  }
  {
    std::lock_guard<std::mutex> g(S.m);
    const std::string bye = bb_net_pkt_(BB_NK_BYE).b;
    for (int i = 0; i < 3; ++i)
      for (auto& [mid, p] : S.peers) bb_net_sendto_(p.sock, p.addr, bye);
    bb_net_clear_session_();
  }
  bb_net_reg_stop_();
  bb_net_upnp_stop_();
}

inline void bb_net_quit_() {
  auto& S = bb_net_;
  if (!S.inited || S.quit) return;
  if (S.started) bb_net_stop_(300);
  S.quit = true;
  for (int i = 0; i < 100 && !S.threadDone; ++i) bb_net_sleep_(2);
}

inline void bb_net_need_game_() {
  bb_net_init_();
  if (!bb_net_.started) bb_RuntimeError("Multiplayer game not started");
}
inline void bb_net_need_no_game_() {
  bb_net_init_();
  if (bb_net_.started) bb_RuntimeError("Multiplayer game already started");
}

// Adresse mit Port aufloesen: "1.2.3.4", "1.2.3.4:2350", "rechner:2350",
// "[2a03:ed00::1]:2350" oder ohne Port "2a03:ed00::1" (NETWORK.md, IPv6
// Punkt 6). Ohne Port gilt der Spielport. want_fam 4/6 verlangt diese
// Familie; sonst nimmt ein Rechnername die erste Adresse einer Familie, fuer
// die ein Socket offen ist. false, wenn es den Rechner nicht gibt.
inline bool bb_net_resolve_(const std::string& text, bb_NetAddr_& out, int want_fam) {
  std::string host = bb_net_trim_(text);
  int port = bb_net_port_();
  if (!host.empty() && host[0] == '[') {
    const size_t close = host.find(']');
    if (close == std::string::npos) return false;
    const std::string rest = host.substr(close + 1);
    if (!rest.empty()) {
      if (rest[0] != ':' || rest.size() < 2) return false;
      port = std::atoi(rest.c_str() + 1);
    }
    host = host.substr(1, close - 1);
  } else {
    const size_t colon = host.find(':');
    if (colon != std::string::npos && colon == host.rfind(':')) {   // mehrere Doppelpunkte: IPv6 ohne Port
      port = std::atoi(host.c_str() + colon + 1);
      host = host.substr(0, colon);
    }
  }
  if (host.empty() || port <= 0 || port > 65535) return false;
  bb_NetAddr_ a;
  if (bb_net_parse_ip_(host, a)) {
    if (want_fam && a.fam != want_fam) return false;
    a.port = port;
    out = a;
    return true;
  }
  addrinfo hints{}, *res = nullptr;
  hints.ai_family = want_fam == 4 ? AF_INET : want_fam == 6 ? AF_INET6 : AF_UNSPEC;
  hints.ai_socktype = SOCK_DGRAM;
  if (getaddrinfo(host.c_str(), nullptr, &hints, &res) != 0 || !res) return false;
  bool found = false;
  for (int pass = 0; pass < 2 && !found; ++pass)
    for (addrinfo* r = res; r && !found; r = r->ai_next) {
      sockaddr_storage ss{};
      std::memcpy(&ss, r->ai_addr, std::min(sizeof(ss), static_cast<size_t>(r->ai_addrlen)));
      a = bb_net_from_sa_(ss);
      if (!a.fam) continue;
      // erster Durchgang: nur Familien mit offenem Socket; zweiter: irgendeine
      if (pass == 0 && !want_fam && bb_net_.sockC[bb_net_fi_(a.fam)] == BB_INVALID_SOCKET) continue;
      found = true;
    }
  freeaddrinfo(res);
  if (!found) return false;
  a.port = port;
  out = a;
  return true;
}

// Bevorzugte Adresse eines Spiels nach vorn (NETWORK.md, IPv6 Punkt 5):
// IPv6, wenn das Spiel eine hat und dieser Rechner sie erreichen kann - also
// wenn es keine IPv4-Adresse gibt, die er erreicht, oder wenn beide Seiten
// eine globale IPv6-Adresse haben. Sonst IPv4. Unter dem Mutex aufrufen.
inline void bb_net_prefer_(bb_NetOffer_& o, bool own_global6) {
  const bb_NetAddr_ *v4 = nullptr, *v6 = nullptr;
  for (auto& a : o.addrs) {
    if (bb_net_sock_for_(a) == BB_INVALID_SOCKET) continue;
    if (a.fam == 4 && !v4) v4 = &a;
    if (a.fam == 6 && !v6) v6 = &a;
  }
  const bb_NetAddr_* best = (v6 && (!v4 || (own_global6 && bb_net_global6_(*v6)))) ? v6 : v4;
  if (!best) return;
  const bb_NetAddr_ keep = *best;
  o.addrs = bb_net_merge_addrs_(keep, o.addrs);
  o.addr = keep;
}

// Alle Adressen zu addr: steht addr bei einem Spiel der letzten Suche, auch
// dessen andere Adressen (JoinNetGame mit NetGameIP$); knock_token wird die
// Kennung eines Spiels vom Listen-Server, zum Klopfen. Unter dem Mutex.
inline bb_NetAddrs_ bb_net_listed_addrs_(const bb_NetAddr_& addr, uint32_t& knock_token, bb_NetAddr_& map4) {
  knock_token = 0;
  map4 = bb_NetAddr_();
  for (auto& o : bb_net_.list)
    for (auto& a : o.addrs)
      if (bb_net_same_addr_(a, addr)) {
        knock_token = o.lan ? 0 : o.token;
        if (!o.lan) map4 = o.map4;
        return bb_net_merge_addrs_(addr, o.addrs);
      }
  return {addr};
}

// Sucht im LAN und beim Listen-Server; Spiele im LAN zuerst, ohne Doppelte
// und ohne das eigene.
inline std::vector<bb_NetOffer_> bb_net_find_(int timeout) {
  auto& S = bb_net_;
  timeout = std::max(0, timeout);
  const int64_t end = bb_net_now_() + timeout;
  {
    std::lock_guard<std::mutex> g(S.m);
    S.offers.clear();
    S.collecting = S.lan != 0;
    S.discLast = 0;
  }
  std::vector<bb_NetOffer_> fromServer = bb_net_server_list_(timeout);
  while (bb_net_now_() < end) bb_net_sleep_(5);
  std::vector<bb_NetOffer_> out;
  {
    std::lock_guard<std::mutex> g(S.m);
    S.collecting = false;
    out = S.offers;
    bool own_global6 = false;
    if (!fromServer.empty())
      for (auto& a : bb_net_own_addrs_()) own_global6 = own_global6 || bb_net_global6_(a);
    for (auto& o : fromServer) {
      if (S.started && o.token && o.token == S.token) continue;
      bool dup = false;
      for (auto& x : out) {
        if (o.token && x.token == o.token) dup = true;
        for (auto& a : o.addrs)
          if (bb_net_same_addr_(x.addr, a)) dup = true;
      }
      if (dup) continue;
      bb_net_prefer_(o, own_global6);
      out.push_back(o);
    }
  }
  int lan = 0;
  for (auto& o : out) lan += o.lan;
  bb_net_log_("search: " + std::to_string(out.size()) + " game(s), " + std::to_string(lan) + " in the LAN, " +
              std::to_string(out.size() - lan) + " from the list server");
  return out;
}

// Klopfen beim Listen-Server (NETWORK.md, IPv6 Punkt 7a): "ich will zu Spiel
// token, von meiner IPv6-Adresse own". Eigener Thread, damit JOIN schon laeuft.
inline void bb_net_knock_run_(uint32_t nonce, std::string url, std::string body) {
  int status = 0;
  const std::string resp = bb_net_trim_(bb_net_http_(true, url, body, 5000, status));
  const bool ok = status == 200 && resp == "ok";
  bb_net_log_(ok ? std::string("knock: accepted by the list server")
                 : "knock: refused (" + (resp.compare(0, 3, "err") == 0 ? resp.substr(0, 24)
                                                                        : "HTTP " + std::to_string(status)) + ")");
  std::lock_guard<std::mutex> g(bb_net_.m);
  if (bb_net_.joinNonce != nonce || bb_net_.joinKnock != 1) return;
  bb_net_.joinKnock = ok ? 2 : -1;
  bb_net_.joinKnockAt = bb_net_now_();
}

// Hole Punching ueber IPv4 (NETWORK.md, "IPv4 durch NAT", Punkt 6): eigene
// Abbildung vom Client-Socket per STUN erfragen (der I/O-Thread sendet und
// wiederholt), dann mit ihr beim Listen-Server klopfen. Der Host schickt ihr
// KNOCK vom Spielport, das oeffnet seinen NAT; der Client schickt schon JOIN
// an map4, das oeffnet seinen eigenen. Eigener Thread, JOIN laeuft weiter.
inline void bb_net_punch_run_(uint32_t nonce, std::string url, std::string knock, std::string list) {
  auto& S = bb_net_;
  bb_NetAddr_ srv;
  for (size_t a0 = 0; !srv.fam;) {   // der erste Server, der sich aufloesen laesst
    const size_t comma = list.find(',', a0);
    std::string one = bb_net_trim_(list.substr(a0, comma == std::string::npos ? std::string::npos : comma - a0));
    if (!one.empty()) {
      if (one.find(':') == std::string::npos) one += ":" + std::to_string(BB_NET_STUN_PORT);
      bb_NetAddr_ a;
      if (bb_net_resolve_(one, a, 4)) srv = a;
    }
    if (comma == std::string::npos) break;
    a0 = comma + 1;
  }
  bb_NetAddr_ map;
  {
    std::lock_guard<std::mutex> g(S.m);
    if (S.joinNonce != nonce || S.joinPunch != 1) return;
    if (srv.fam) {
      S.joinStun = bb_NetStunSrv_();
      S.joinStun.addr = srv;
      S.joinMap = bb_NetAddr_();
      S.joinStunOn = true;
    }
  }
  for (bool waiting = srv.fam != 0; waiting;) {
    bb_net_sleep_(5);
    std::lock_guard<std::mutex> g(S.m);
    if (S.joinNonce != nonce || !S.joining) return;
    map = S.joinMap;
    waiting = !map.fam && (S.joinStun.tries < BB_NET_STUN_TRIES || bb_net_now_() - S.joinStun.sent < BB_NET_STUN_RETRY);
  }
  if (!map.fam) {
    bb_net_log_("join: no STUN answer, no hole punching");
    std::lock_guard<std::mutex> g(S.m);
    if (S.joinNonce == nonce) S.joinPunch = -1;
    return;
  }
  bb_net_log_("join: STUN mapping found, knocking over IPv4");
  int status = 0;
  const std::string resp = bb_net_trim_(bb_net_http_(true, url, knock + "&ip4=" + bb_net_urlenc_(bb_net_ip_text_(map)) +
                                                                  "&port=" + std::to_string(map.port), 5000, status));
  const bool ok = status == 200 && resp == "ok";
  if (!ok)
    bb_net_log_("knock over IPv4: refused (" + (resp.compare(0, 3, "err") == 0 ? resp.substr(0, 24)
                                                : "HTTP " + std::to_string(status)) + ")");
  std::lock_guard<std::mutex> g(S.m);
  if (S.joinNonce != nonce || S.joinPunch != 1) return;
  S.joinPunch = ok ? 2 : -1;
  S.joinPunchAt = bb_net_now_();
}

// Beitritt an den Adressen addrs (alle zugleich, die erste Antwort gewinnt);
// 1 beigetreten, 0 nicht (Grund auf stderr, wenn quiet = false). knock_token:
// das Spiel stammt vom Listen-Server und hat diese Kennung; hat es eine
// IPv6-Adresse, klopft der Client dort an und wartet laenger, bis der Host
// nachgefragt und seine Firewall geoeffnet hat. map4: Abbildung des
// Spielports hinter dem NAT des Hosts (Feld 7); dann Hole Punching ueber IPv4.
inline int bb_net_join_(const bb_NetAddrs_& addrs, const std::string& name, bool quiet, uint32_t knock_token = 0,
                        const bb_NetAddr_& map4 = bb_NetAddr_()) {
  auto& S = bb_net_;
  if (addrs.empty()) return 0;
  const int64_t start = bb_net_now_();
  bool mapAdded = false, viaMap = false;   // STUN-Abbildung zusaetzlich versucht / Beitritt darueber
  {
    std::lock_guard<std::mutex> g(S.m);
    S.joining = true;
    S.joinAddrs = addrs;
    S.joinPunch = 0;
    S.joinStunOn = false;
    S.joinMap = bb_NetAddr_();
    S.joinName = name;
    S.joinNonce = S.rng() | 1u;
    S.joinOwn = bb_net_own_addrs_();
    S.joinResult = 0;
    S.joinReason.clear();
    S.joinLast = 0;
    S.joinKnock = 0;
    S.joinReject = 0;
    bb_net_log_("join: trying " + bb_net_fams_text_(addrs) + (knock_token ? ", game from the list server" : ""));
    const std::string url = bb_net_server_();
    bool v6target = false;
    for (auto& a : addrs) v6target = v6target || (a.fam == 6 && bb_net_sock_for_(a) != BB_INVALID_SOCKET);
    if (knock_token && v6target && !url.empty())
      for (auto& own : S.joinOwn)
        if (own.fam == 6) {
          S.joinKnock = 1;
          std::thread(bb_net_knock_run_, S.joinNonce, url,
                      "a=knock&app=" + bb_net_urlenc_(bb_net_app_()) + "&token=" + std::to_string(knock_token) +
                          "&ip6=" + bb_net_urlenc_(bb_net_ip_text_(own)) + "&port=" + std::to_string(own.port))
              .detach();
          break;
        }
    // Hole Punching ueber IPv4: das Spiel hat eine Abbildung, dieser Rechner
    // einen IPv4-Socket und STUN ist an (wie beim Hosten)
    if (knock_token && map4.fam == 4 && S.sockC[0] != BB_INVALID_SOCKET && !url.empty() && bb_net_stun_on_()) {
      bool listed = false;
      for (auto& a : S.joinAddrs) listed = listed || bb_net_same_addr_(a, map4);
      if (!listed && S.joinAddrs.size() < BB_NET_ADDRS) {
        S.joinAddrs.push_back(map4);
        mapAdded = true;
        bb_net_log_("join: also trying the host's STUN mapping (IPv4)");
      }
      S.joinPunch = 1;
      std::thread(bb_net_punch_run_, S.joinNonce, url,
                  "a=knock&app=" + bb_net_urlenc_(bb_net_app_()) + "&token=" + std::to_string(knock_token),
                  bb_net_stun_list_())
          .detach();
    }
  }
  int result = 0, knock = 0, reject = 0, fam = 0, punch = 0;
  std::string reason;
  for (;;) {
    {
      std::lock_guard<std::mutex> g(S.m);
      int64_t end = start + 3000;
      if (S.joinKnock == 1) end = std::max(end, start + 6000);   // Antwort des Listen-Servers abwarten
      if (S.joinKnock == 2) end = std::max(end, S.joinKnockAt + BB_NET_KNOCK_POLL + 2000);
      if (S.joinPunch == 1) end = std::max(end, start + 8000);   // STUN (bis 1,5 s) und Listen-Server abwarten
      if (S.joinPunch == 2) end = std::max(end, S.joinPunchAt + BB_NET_KNOCK_POLL + 2000);
      if (S.joinResult != 0 || bb_net_now_() >= end) {
        result = S.joinResult;
        reason = S.joinReason;
        knock = S.joinKnock;
        punch = S.joinPunch;
        S.joinStunOn = false;
        reject = S.joinReject;
        const auto hp = S.peers.find(S.hostMachine);
        if (result == 1 && hp != S.peers.end()) {
          fam = hp->second.addr.fam;
          viaMap = mapAdded && bb_net_same_addr_(hp->second.addr, map4);
        }
        S.joining = false;
        break;
      }
    }
    bb_net_sleep_(5);
  }
  const std::string took = bb_net_secs_(bb_net_now_() - start);
  std::string knocked = knock == 2 ? " (knock accepted)" : knock == -1 ? " (knock refused)" : "";
  if (punch == 2) knocked += result == 1 ? " (hole punched)" : " (no answer after knocking over IPv4)";
  if (result == 1) {
    // Ueber welche IPv4 (Netchat-Runde 2, Bericht A): die gelistete Adresse
    // oder die STUN-Abbildung des Hosts; nur wenn sie verschieden sind
    std::string via;
    if (fam == 4 && mapAdded) via = viaMap ? " via the host's STUN mapping" : " via the listed address";
    bb_net_log_(std::string("join: joined over ") + bb_net_fam_name_(fam) + via + " after " + took + knocked);
    return 1;
  }
  if (result < 0)
    bb_net_log_(std::string("join: refused by the host (") +
                (reject == BB_NR_PROTOCOL ? "other protocol version" : reject == BB_NR_APP ? "other program ID"
                 : reject == BB_NR_NAME ? "other game name" : reject == BB_NR_FULL ? "game full" : "game closed") + ")");
  else
    bb_net_log_("join: no answer after " + took + knocked);
  if (!quiet) {
    if (result < 0) std::cerr << "JoinNetGame: " << reason << "\n";
    else {
      std::string where;
      for (auto& a : addrs) where += (where.empty() ? "" : ", ") + bb_net_addr_text_(a);
      std::cerr << "JoinNetGame: no answer from " << where << "\n";
    }
  }
  return 0;
}

inline int bb_net_host_(const std::string& name) {
  auto& S = bb_net_;
  std::lock_guard<std::mutex> g(S.m);
  const int port = bb_net_port_();
  if (!bb_net_open_host_(port)) {
    std::cerr << "HostNetGame: port " << port << " is in use\n";
    bb_net_log_("hosting failed: game port " + std::to_string(port) + " is in use");
    return 0;
  }
  S.isHost = true;
  S.lost = false;
  S.myMachine = S.hostMachine = 1;
  S.nextMachine = 2;
  S.nextOrder = 1;
  S.localCounter = 0;
  S.token = S.rng() | 1u;
  S.gameName = name;
  S.machines.clear();
  S.machines[1] = bb_NetMachine_();
  S.players.clear();
  S.peers.clear();
  S.queue.clear();
  S.queueBytes = 0;
  S.cur = bb_NetMsg_();
  S.started = true;
  bb_net_log_("hosting: game port " + std::to_string(port) + ", IPv4 " +
              (S.sockH[0] != BB_INVALID_SOCKET ? "yes" : "no") + ", IPv6 " +
              (S.sockH[1] != BB_INVALID_SOCKET ? "yes" : "no"));
  bb_net_reg_start_();
  bb_net_upnp_start_();
  bb_net_stun_start_();
  return 2;
}

inline std::string bb_net_default_name_() {
  std::string exe;
#ifdef _WIN32
  char buff[MAX_PATH + 1];
  exe.assign(buff, GetModuleFileNameA(nullptr, buff, MAX_PATH));
#else
  if (bb_argc_ > 0) exe = bb_argv_[0];
#endif
  const size_t sep = exe.find_last_of("\\/");
  if (sep != std::string::npos) exe = exe.substr(sep + 1);
  const size_t dot = exe.find_last_of('.');
  if (dot != std::string::npos) exe = exe.substr(0, dot);
  return exe.empty() ? std::string("game") : exe;
}

// ============================================================
// Die Befehle von Blitz3D
// ============================================================

// Ohne Dialog: kurz suchen, beitreten (1), sonst hosten (2).
inline int bb_StartNetGame() {
  bb_net_need_no_game_();
  if (!bb_net_have_client_()) return 0;
  if (!bb_net_.extJoin.empty()) {
    bb_NetAddr_ a;
    if (!bb_net_resolve_(bb_net_.extJoin, a)) {
      std::cerr << "StartNetGame: unknown host '" << bb_net_.extJoin << "'\n";
      return 0;
    }
    return bb_net_join_({a}, "", false);
  }
  for (int round = 0; round < 2; ++round) {
    if (round == 1) {
      // Zufaellige Pause: starten zwei Rechner gleichzeitig, hostet nur einer.
      int pause;
      {
        std::lock_guard<std::mutex> g(bb_net_.m);
        pause = static_cast<int>(bb_net_.rng() % 501);
      }
      bb_net_sleep_(pause);
    }
    for (auto& o : bb_net_find_(round == 0 ? 1000 : 500))
      if (bb_net_join_(o.addrs, "", true, o.lan ? 0 : o.token, o.map4)) return 1;
  }
  return bb_net_host_(bb_net_default_name_());
}

inline int bb_HostNetGame(const bbString& game_name) {
  bb_net_need_no_game_();
  if (!bb_net_have_client_()) return 0;
  return bb_net_host_(game_name);
}

// Leere IP oder 0.0.0.0: im LAN (und beim Listen-Server) nach dem Spiel suchen.
// Ein leerer Name passt auf jedes Spiel.
inline int bb_JoinNetGame(const bbString& game_name, const bbString& ip_address) {
  bb_net_need_no_game_();
  if (!bb_net_have_client_()) return 0;
  const std::string ip = bb_net_trim_(ip_address);
  if (ip.empty() || ip == "0.0.0.0") {
    const std::string want = bb_net_lower_(game_name);
    bool any = false;
    for (auto& o : bb_net_find_(1000)) {
      if (!want.empty() && bb_net_lower_(o.name) != want) continue;
      any = true;
      if (bb_net_join_(o.addrs, game_name, true, o.lan ? 0 : o.token, o.map4)) return 1;
    }
    std::cerr << "JoinNetGame: " << (any ? "could not join" : "found no") << " game '" << game_name << "'\n";
    return 0;
  }
  bb_NetAddr_ a;
  if (!bb_net_resolve_(ip, a)) {
    std::cerr << "JoinNetGame: unknown host '" << ip << "'\n";
    return 0;
  }
  bb_NetAddrs_ addrs;
  uint32_t token = 0;
  bb_NetAddr_ map4;
  {
    std::lock_guard<std::mutex> g(bb_net_.m);
    addrs = bb_net_listed_addrs_(a, token, map4);   // NetGameIP$ eines gefundenen Spiels: auch seine anderen Adressen
  }
  return bb_net_join_(addrs, game_name, false, token, map4);
}

inline void bb_StopNetGame() {
  bb_net_init_();
  if (bb_net_.started) bb_net_stop_(500);
}

inline int bb_CreateNetPlayer(const bbString& name) {
  bb_net_need_game_();
  auto& S = bb_net_;
  std::lock_guard<std::mutex> g(S.m);
  if (S.lost || S.localCounter >= 0xFFFF) return 0;
  const int id = (S.myMachine << 16) | ++S.localCounter;
  bb_NetPlayer_& pl = S.players[id];
  pl.name = name;
  pl.machine = S.myMachine;
  const std::string payload = bb_net_padd_payload_(id, pl);
  if (S.isHost) for (auto& [mid, p] : S.peers) bb_net_send_rel_(p, payload);
  else if (S.migrating) S.pendingOut.push_back(payload);
  else if (S.peers.count(S.hostMachine)) bb_net_send_rel_(S.peers[S.hostMachine], payload);
  return id;
}

inline void bb_DeleteNetPlayer(int player) {
  bb_net_init_();
  auto& S = bb_net_;
  if (!S.started) return;
  std::lock_guard<std::mutex> g(S.m);
  const auto it = S.players.find(player);
  if (it == S.players.end() || it->second.machine != S.myMachine) return;
  S.players.erase(it);
  const std::string payload = bb_net_id_payload_(BB_NS_PDEL, player);
  if (S.isHost) for (auto& [mid, p] : S.peers) bb_net_send_rel_(p, payload);
  else if (S.migrating) S.pendingOut.push_back(payload);
  else if (S.peers.count(S.hostMachine)) bb_net_send_rel_(S.peers[S.hostMachine], payload);
}

inline bbString bb_NetPlayerName(int player) {
  if (player == 0) return "<all>";
  bb_net_init_();
  std::lock_guard<std::mutex> g(bb_net_.m);
  const auto it = bb_net_.players.find(player);
  if (it != bb_net_.players.end()) return it->second.name;
  const auto gone = bb_net_.goneNames.find(player);
  return gone == bb_net_.goneNames.end() ? bbString("<unknown>") : gone->second;
}

inline int bb_NetPlayerLocal(int player) {
  bb_net_init_();
  std::lock_guard<std::mutex> g(bb_net_.m);
  const auto it = bb_net_.players.find(player);
  return bb_net_.started && it != bb_net_.players.end() && it->second.machine == bb_net_.myMachine;
}

// to_player = 0: an alle anderen Programme. Zuverlaessig ist die Vorgabe.
inline void bb_SendNetMsg(int type, const bbString& msg, int from_player, int to_player = 0, int reliable = 1) {
  bb_net_need_game_();
  auto& S = bb_net_;
  if (type == 0) return;   // 0 hiesse "keine Nachricht"
  if (msg.size() > BB_NET_MAX_MSG) {
    std::cerr << "SendNetMsg: message longer than " << (BB_NET_MAX_MSG >> 20) << " MB, not sent\n";
    return;
  }
  std::lock_guard<std::mutex> g(S.m);
  if (S.lost) return;
  bb_NetMsg_ m;
  m.type = type;
  m.from = from_player;
  m.to = to_player;
  m.data = msg;
  if (to_player != 0) {
    const auto it = S.players.find(to_player);
    if (it == S.players.end()) return;
    if (it->second.machine == S.myMachine) { bb_net_queue_msg_(std::move(m)); return; }
  }
  const std::string payload = bb_net_msg_payload_(m);
  if (S.isHost) bb_net_route_(S.myMachine, m, payload, reliable != 0);
  else if (S.migrating) { if (reliable) S.pendingOut.push_back(payload); }
  else if (S.peers.count(S.hostMachine)) bb_net_send_(S.peers[S.hostMachine], payload, reliable != 0);
}

inline int bb_RecvNetMsg() {
  bb_net_need_game_();
  std::lock_guard<std::mutex> g(bb_net_.m);
  // die 101 ist gelesen: der Name des Gegangenen wird nicht mehr gebraucht
  if (bb_net_.cur.type == 101) bb_net_.goneNames.erase(bb_net_.cur.from);
  if (bb_net_.queue.empty()) return 0;
  bb_net_.cur = std::move(bb_net_.queue.front());
  bb_net_.queueBytes -= std::min(bb_net_.queueBytes, bb_net_.cur.data.size());
  bb_net_.queue.pop_front();
  return 1;
}

inline int bb_NetMsgType() { std::lock_guard<std::mutex> g(bb_net_.m); return bb_net_.cur.type; }
inline int bb_NetMsgFrom() { std::lock_guard<std::mutex> g(bb_net_.m); return bb_net_.cur.from; }
inline int bb_NetMsgTo()   { std::lock_guard<std::mutex> g(bb_net_.m); return bb_net_.cur.to; }
inline bbString bb_NetMsgData() { std::lock_guard<std::mutex> g(bb_net_.m); return bb_net_.cur.data; }

// ============================================================
// Spielsuche und Einstellungen (BLTZNXT)
// ============================================================

inline int bb_FindNetGames(int timeout = 1000) {
  if (!bb_net_init_()) return 0;
  std::vector<bb_NetOffer_> found = bb_net_find_(timeout);
  std::lock_guard<std::mutex> g(bb_net_.m);
  bb_net_.list = std::move(found);
  return static_cast<int>(bb_net_.list.size());
}

inline const bb_NetOffer_* bb_net_listed_(int index) {
  return (index >= 1 && index <= static_cast<int>(bb_net_.list.size())) ? &bb_net_.list[index - 1] : nullptr;
}

inline bbString bb_NetGameName(int index) {
  std::lock_guard<std::mutex> g(bb_net_.m);
  const bb_NetOffer_* o = bb_net_listed_(index);
  return o ? o->name : bbString();
}

inline bbString bb_NetGameIP(int index) {
  std::lock_guard<std::mutex> g(bb_net_.m);
  const bb_NetOffer_* o = bb_net_listed_(index);
  if (!o) return bbString();
  // ohne Port, wenn es der Spielport ist; sonst "1.2.3.4:port" oder "[2a03::1]:port"
  return o->addr.port == bb_net_port_() ? bb_net_ip_text_(o->addr) : bb_net_addr_text_(o->addr);
}

inline int bb_NetGamePlayers(int index) {
  std::lock_guard<std::mutex> g(bb_net_.m);
  const bb_NetOffer_* o = bb_net_listed_(index);
  return o ? o->players : 0;
}

inline int bb_NetGameLAN(int index) {
  std::lock_guard<std::mutex> g(bb_net_.m);
  const bb_NetOffer_* o = bb_net_listed_(index);
  return o ? o->lan : 0;
}

// 1, solange dieses Programm das Spiel hostet (auch nach einer Migration).
inline int bb_NetGameHost() {
  std::lock_guard<std::mutex> g(bb_net_.m);
  return bb_net_.started && bb_net_.isHost && !bb_net_.lost;
}

inline void bb_NetGameApp(const bbString& id) {
  bb_net_init_();
  std::lock_guard<std::mutex> g(bb_net_.m);
  bb_net_.codeApp = id;
}

inline void bb_NetGamePort(int port) {
  bb_net_init_();
  std::lock_guard<std::mutex> g(bb_net_.m);
  bb_net_.codePort = (port > 0 && port < 65536) ? port : 0;
}

inline void bb_NetGameServer(const bbString& url) {
  bb_net_init_();
  std::lock_guard<std::mutex> g(bb_net_.m);
  bb_net_.codeServer = bb_net_trim_(url);
}

// UPnP beim Hosten ein (Vorgabe) oder aus, etwa fuer reine LAN-Spiele.
inline void bb_NetGameUPnP(int enable) {
  bb_net_init_();
  std::lock_guard<std::mutex> g(bb_net_.m);
  bb_net_.codeUpnp = enable != 0;
}

// STUN-Server fuer Hole Punching: "host:port[,host:port]", leer schaltet STUN
// ab (NETWORK.md, "IPv4 durch NAT"). Eine Einstellung von aussen
// (BLTZNXT_NET_STUN, stun = in der .net-Datei) gewinnt. Wirkt beim naechsten
// HostNetGame.
inline void bb_NetGameStun(const bbString& servers) {
  bb_net_init_();
  std::lock_guard<std::mutex> g(bb_net_.m);
  bb_net_.codeStun = bb_net_trim_(servers);
}

// 1: der Router leitet den Spielport weiter, 0: nicht, -1: die Antwort steht noch aus.
// Diagnose-Log in eine Datei schreiben ("" schliesst es). Eine Einstellung
// von aussen (BLTZNXT_NET_LOG, log = in der .net-Datei) gewinnt.
inline void bb_NetGameLog(const bbString& file) {
  bb_net_init_();
  if (!bb_net_.extLog.empty()) return;
  bb_net_log_open_(bb_net_trim_(file));
  bb_net_log_env_();
}

// HTTP-Status der letzten Abfrage der Liste beim Listen-Server: 200 bei
// Erfolg, sonst der Fehler (etwa 404), 0 ohne Antwort, -1 nie gefragt.
inline int bb_NetGameServerStatus() { return bb_net_.serverStatus; }

// Einen Bericht an den Listen-Server schicken (a=report, samples/netchat/
// KONZEPT.md): 1, wenn er "ok" antwortet, sonst 0 mit dem Grund auf stderr.
// Wartet auf die Antwort, hoechstens 10 s. Der Text geht unveraendert hinaus;
// was drinsteht, verantwortet das Programm (Netchat: keine Adressen, keine
// Namen). Hoechstens 16 KB, der Listen-Server prueft das ebenso.
inline int bb_NetGameReport(const bbString& text) {
  bb_net_init_();
  const std::string url = bb_net_server_();
  if (url.empty()) {
    std::cerr << "NetGameReport: no list server set (NetGameServer)\n";
    return 0;
  }
  if (text.size() > 16384) {
    std::cerr << "NetGameReport: the report has " << text.size() << " bytes, at most 16384 are allowed\n";
    return 0;
  }
  const std::string body = "a=report&app=" + bb_net_urlenc_(bb_net_app_()) +
                           "&v=" + std::to_string(BB_NET_VERSION) + "&text=" + bb_net_urlenc_(text);
  int status = 0;
  const std::string resp = bb_net_trim_(bb_net_http_(true, url, body, 10000, status));
  if (status == 200 && resp == "ok") {
    bb_net_log_("report: sent to the list server");
    return 1;
  }
  const std::string why = status == 200 ? resp.substr(0, 80)
                                        : (status ? "HTTP " + std::to_string(status) : std::string("no answer"));
  std::cerr << "NetGameReport: not sent (" << why << ")\n";
  bb_net_log_("report: not sent (" + why + ")");
  return 0;
}

inline int bb_NetGameForwarded() {
  std::lock_guard<std::mutex> g(bb_net_.m);
  return bb_net_.started && bb_net_.isHost ? bb_net_.upnpState : 0;
}

#endif // BB_NET_H
