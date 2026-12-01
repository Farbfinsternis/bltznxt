#!/usr/bin/env node
// Listen-Server fuer die Spielsuche von BLTZNXT (NETWORK.md, Abschnitt Listen-Server).
//
// Ein Spiel meldet sich beim Hosten an (HostNetGame mit NetGameServer), schickt
// alle 30 s ein Lebenszeichen und meldet sich beim Ende ab. FindNetGames fragt
// die Liste ab. Das Spiel selbst laeuft weiter direkt zwischen den Spielern;
// dieser Server vermittelt nur.
//
// Nur Node.js ohne weitere Pakete, Daten im Speicher. Fuer Webspace ohne Node
// gibt es dieselbe Schnittstelle als games.php.
//
//   node listserver.js --port 8080
//   node listserver.js --host 127.0.0.1 --port 28790 --lifetime 30     (Tests)
//   node listserver.js ... --gone      (Tests: jede Anfrage 404, wie ein umbenanntes games.php)
//   node listserver.js ... --reports <datei>   a=report haengt Berichte an diese Datei an
//
// Schnittstelle, eine URL, Antwort Text (UTF-8, eine Zeile je Spiel):
//
//   GET  ?a=list&app=<id>&v=<version>   name<TAB>ip<TAB>port<TAB>players<TAB>token<TAB>ip6<TAB>map4
//   POST a=host&app=&name=&port=&players=&v=&token=&ip6=&map4=   ok <key>   | err <grund>
//   POST a=beat&key=&players=&map4=                        ok         | err gone
//   POST a=bye&key=                                        ok
//   POST a=knock&app=&token=&ip6=&port=  (oder ip4= statt ip6=)  ok   | err <grund>
//   POST a=knocks&key=                     ok, dann je Klopfer addr<TAB>port | err gone
//   POST a=report&app=&v=&text=                         ok         | err <grund>  (Bericht, nur mit --reports)
//
// Klopfen (NETWORK.md, IPv6 Punkt 7a): Ohne NAT steht bei IPv6 nur die
// Firewall des Routers im Weg. Ein Client meldet "ich will zu Spiel (app,
// token), von Adresse ip6, Port port"; der Host fragt alle 3 s nach (a=knocks,
// zaehlt auch als Lebenszeichen) und schickt jedem Klopfer ein paar Pakete,
// das oeffnet seine Firewall fuer genau diese Adresse. Klopfer gelten 30 s,
// hoechstens 16 je Spiel; die Abfrage leert die Liste.
//
// ip ist die IPv4-Adresse des Hosts, ip6 seine IPv6-Adresse; leer, wo eine
// fehlt (NETWORK.md, IPv6 Punkt 4). Kommt die Anmeldung ueber IPv4, sieht der
// Server die IPv6-Adresse des Hosts nie: der Host nennt sie selbst (ip6=),
// angenommen wird nur eine globale (2000::/3). Kommt die Anmeldung ueber
// IPv6, gilt die Absenderadresse und ip6= nicht.
//
// map4 ist die oeffentliche IPv4-Adresse mit Port, unter der der Spielport
// des Hosts hinter seinem NAT erscheint; der Host erfaehrt sie von einem
// STUN-Server (NETWORK.md, "IPv4 durch NAT", Punkt 5). Ein Client klopft mit
// seiner eigenen Abbildung (ip4= und port=); der Host schickt ihr Pakete, das
// oeffnet seinen NAT, waehrend der Client JOIN an map4 schickt (Hole
// Punching). Angenommen wird nur eine oeffentliche IPv4-Adresse.

'use strict';
const http = require('http');
const fs = require('fs');
const net = require('net');
const crypto = require('crypto');

const EXPIRE = 90 * 1000;   // ohne Lebenszeichen faellt ein Eintrag weg
const MAX_PER_IP = 8;       // Eintraege je Absender-IP
const MAX_TEXT = 64;        // Laenge von Name und Kennung
const RATE = 60;            // Anfragen je IP und Minute
const KNOCK_TTL = 30 * 1000; // so lange wartet ein Klopfer auf die Abfrage des Hosts
const MAX_KNOCKS = 16;      // offene Klopfer je Spiel
const MAX_REPORT = 16384;   // Bytes je Bericht (a=report)
const REPORTS_PER_HOUR = 5; // Berichte je IP und Stunde
const MAX_REPORTS_FILE = 5 * 1024 * 1024; // groesser: err full

const opt = { host: '0.0.0.0', port: 8080, lifetime: 0, trustProxy: false, quiet: false, localIp6: false, localIp4: false, gone: false, reports: '' };
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a === '--host') opt.host = process.argv[++i];
  else if (a === '--port') opt.port = Number(process.argv[++i]);
  else if (a === '--lifetime') opt.lifetime = Number(process.argv[++i]);
  else if (a === '--trust-proxy') opt.trustProxy = true;
  else if (a === '--quiet') opt.quiet = true;
  else if (a === '--allow-local-ip6') opt.localIp6 = true;   // nur Tests: ip6= auch ::1 und LAN
  else if (a === '--allow-local-ip4') opt.localIp4 = true;   // nur Tests: map4= und ip4= auch 127.0.0.1 und LAN
  else if (a === '--gone') opt.gone = true;                  // nur Tests: merkt ein Programm, dass der Listen-Server weg ist?
  else if (a === '--reports') opt.reports = process.argv[++i]; // Datei fuer a=report
  else { console.error('unknown option ' + a); process.exit(2); }
}

const games = new Map();   // key -> Eintrag
const hits = new Map();    // ip -> Zeitpunkte
const reportHits = new Map(); // ip -> Zeitpunkte der Berichte (a=report)

const log = (t) => { if (!opt.quiet) console.log(new Date().toTimeString().slice(0, 8), t); };
const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
function number(t, low, high, def) {
  if (!/^\d+$/.test(String(t || ''))) return def;
  const v = Number(t);
  return v >= low && v <= high ? v : def;
}

// ip6= des Hosts: eine globale IPv6-Adresse (2000::/3), sonst ''
function ip6Param(t) {
  t = String(t || '').trim().toLowerCase();
  if (!net.isIPv6(t) || t.includes('%')) return '';
  if (opt.localIp6) return t;
  const first = parseInt(t.split(':')[0] || '0', 16);
  return t.startsWith('::') || (first & 0xe000) !== 0x2000 ? '' : t;
}

// Oeffentliche IPv4-Adresse (nicht privat, Loopback, Carrier-NAT, Link-local,
// Multicast); sonst ''
function ip4Param(t) {
  t = String(t || '').trim();
  if (!net.isIPv4(t)) return '';
  if (opt.localIp4) return t;
  const [a, b] = t.split('.').map(Number);
  const local = a === 0 || a === 10 || a === 127 || a >= 224 || (a === 172 && (b & 0xf0) === 16) ||
                (a === 192 && b === 168) || (a === 100 && (b & 0xc0) === 64) || (a === 169 && b === 254);
  return local ? '' : t;
}

// map4= des Hosts: "ip:port" mit oeffentlicher IPv4, sonst ''
function map4Param(t) {
  const m = /^([0-9.]+):([0-9]+)$/.exec(String(t || '').trim());
  if (!m || !ip4Param(m[1])) return '';
  const port = number(m[2], 1, 65535, null);
  return port === null ? '' : m[1] + ':' + port;
}

function handle(ip, p) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60000);
  recent.push(now);
  hits.set(ip, recent);
  if (recent.length > RATE) return 'err busy';
  for (const [k, g] of games) if (now - g.seen > EXPIRE) games.delete(k);

  switch (p.get('a')) {
    case 'list': {
      const app = clean(p.get('app')).toLowerCase(), v = p.get('v') || '';
      const lines = [];
      for (const g of games.values())
        if (g.app === app && (!v || g.v === v))
          lines.push([g.name, net.isIPv6(g.ip) ? '' : g.ip, g.port, g.players, g.token,
                      net.isIPv6(g.ip) ? g.ip : g.ip6, g.map4].join('\t'));
      return lines.length ? lines.join('\n') + '\n' : '';
    }
    case 'host': {
      const port = number(p.get('port'), 1, 65535, null);
      if (port === null) return 'err port';
      let n = 0;
      for (const g of games.values()) if (g.ip === ip) n++;
      if (n >= MAX_PER_IP) return 'err limit';
      const key = crypto.randomBytes(16).toString('hex');
      const g = {
        app: clean(p.get('app')).toLowerCase(), name: clean(p.get('name')), ip, port,
        ip6: net.isIPv6(ip) ? '' : ip6Param(p.get('ip6')),
        players: number(p.get('players'), 0, 65535, 0), v: clean(p.get('v')),
        token: number(p.get('token'), 0, 4294967295, 0), seen: now,
        map4: map4Param(p.get('map4')),
      };
      games.set(key, g);
      log(`host ${ip}:${port}${g.ip6 ? ' ip6 ' + g.ip6 : ''}${g.map4 ? ' map4 ' + g.map4 : ''} app='${g.app}' name='${g.name}'`);
      return 'ok ' + key;
    }
    case 'beat': {
      const g = games.get(p.get('key') || '');
      if (!g) return 'err gone';
      g.seen = now;
      g.players = number(p.get('players'), 0, 65535, g.players);
      const map4 = map4Param(p.get('map4'));
      if (map4 && map4 !== g.map4) { g.map4 = map4; log(`map4 ${map4} name='${g.name}'`); }
      return 'ok';
    }
    case 'bye': {
      const key = p.get('key') || '', g = games.get(key);
      if (g) { games.delete(key); log(`bye ${g.ip}:${g.port} name='${g.name}'`); }
      return 'ok';
    }
    case 'knock': {
      const app = clean(p.get('app')).toLowerCase(), token = number(p.get('token'), 1, 4294967295, 0);
      let g = null;
      for (const x of games.values()) if (token && x.app === app && x.token === token) g = x;
      if (!g) return 'err gone';
      // ip4=: die Abbildung des Clients aus STUN (Hole Punching), nur oeffentlich.
      // Sonst IPv6: ueber IPv6 gilt die Absenderadresse, sonst die angegebene,
      // wenn sie global ist
      let addr;
      if (p.get('ip4')) {
        addr = ip4Param(p.get('ip4'));
        if (!addr) return 'err ip4';
      } else {
        addr = net.isIPv6(ip) ? ip : ip6Param(p.get('ip6'));
        if (!addr) return 'err ip6';
      }
      const port = number(p.get('port'), 1, 65535, null);
      if (port === null) return 'err port';
      g.knocks = (g.knocks || []).filter((k) => now - k.t < KNOCK_TTL);
      if (g.knocks.length >= MAX_KNOCKS) return 'err limit';
      g.knocks.push({ addr, port, t: now });
      log(`knock ${net.isIPv6(addr) ? '[' + addr + ']' : addr}:${port} -> name='${g.name}'`);
      return 'ok';
    }
    case 'knocks': {
      const g = games.get(p.get('key') || '');
      if (!g) return 'err gone';
      g.seen = now;
      const lines = (g.knocks || []).filter((k) => now - k.t < KNOCK_TTL).map((k) => k.addr + '\t' + k.port);
      g.knocks = [];
      return ['ok', ...lines].join('\n') + '\n';
    }
    case 'report': {
      // Ein anonymer Bericht (Netchat-Test, KONZEPT.md bis 2f3cf2b in der Git-Historie): an die Datei
      // anhaengen, ohne IP-Adresse und ohne Uhrzeit, nur mit dem Tag
      if (!opt.reports) return 'err off';
      if (p.get('_toolong')) return 'err too large';
      const recentReports = (reportHits.get(ip) || []).filter((t) => now - t < 3600 * 1000);
      if (recentReports.length >= REPORTS_PER_HOUR) return 'err busy';
      const text = String(p.get('text') || '').replace(/\r\n?/g, '\n').replace(/[^\n\t\x20-\x7e -￿]/g, '');
      if (!text.trim()) return 'err empty';
      if (text.length > MAX_REPORT) return 'err too large';
      let size = 0;
      try { size = fs.statSync(opt.reports).size; } catch (e) { size = 0; }
      if (size > MAX_REPORTS_FILE) return 'err full';
      const app = clean(p.get('app')).toLowerCase() || '-';
      const v = number(p.get('v'), 0, 999999, 0);
      const day = new Date().toISOString().slice(0, 10);
      try {
        fs.appendFileSync(opt.reports, `==== report received ${day}, app ${app}, protocol ${v} ====\n` +
                          text.replace(/\n*$/, '\n') + '\n');
      } catch (e) {
        return 'err write';
      }
      recentReports.push(now);
      reportHits.set(ip, recentReports);
      log(`report: ${text.length} characters, app '${app}'`);
      return 'ok';
    }
  }
  return 'err action';
}

const server = http.createServer((req, res) => {
  let body = '';
  // ein Bericht (a=report) braucht bis 16 KB, prozentkodiert bis 48 KB
  let tooLong = false;
  req.on('data', (c) => { if (body.length < 65536) body += c; else tooLong = true; });
  req.on('end', () => {
    const p = new URLSearchParams(new URL(req.url, 'http://x').search);
    for (const [k, v] of new URLSearchParams(body)) p.set(k, v);
    if (tooLong) p.set('_toolong', '1');
    let ip = req.socket.remoteAddress || '';
    if (opt.trustProxy && req.headers['x-forwarded-for']) ip = req.headers['x-forwarded-for'].split(',')[0].trim();
    ip = ip.replace(/^::ffff:/, '');
    if (opt.gone) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not Found'); return; }
    const text = handle(ip, p);
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': Buffer.byteLength(text) });
    res.end(text);
  });
});
server.listen(opt.port, opt.host, () => log(`listening on ${opt.host}:${opt.port}`));
if (opt.lifetime > 0) setTimeout(() => process.exit(0), opt.lifetime * 1000);
