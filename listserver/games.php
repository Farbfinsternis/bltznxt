<?php
// Listen-Server fuer die Spielsuche von BLTZNXT, fuer Webspace mit PHP 7.4+
// und SQLite (PDO). Gleiche Schnittstelle wie listserver.js; Beschreibung in
// README.md daneben und in NETWORK.md, Abschnitt Listen-Server.
//
// Hochladen, im Spiel   NetGameServer "https://example.org/games.php"   setzen,
// fertig. Die Datenbank games.sqlite legt das Skript selbst an, im selben
// Ordner (der Ordner muss fuer PHP beschreibbar sein; DB_FILE aendert den Ort).
//
//   GET  ?a=list&app=<id>&v=<version>   name<TAB>ip<TAB>port<TAB>players<TAB>token<TAB>ip6<TAB>map4
//   POST a=host&app=&name=&port=&players=&v=&token=&ip6=&map4=   ok <key>   | err <grund>
//   POST a=beat&key=&players=&map4=                        ok         | err gone
//   POST a=bye&key=                                        ok
//   POST a=knock&app=&token=&ip6=&port=  (oder ip4= statt ip6=)  ok   | err <grund>
//   POST a=knocks&key=                     ok, dann je Klopfer addr<TAB>port | err gone
//   POST a=report&app=&v=&text=                         ok         | err <grund>
//
// Klopfen (NETWORK.md, IPv6 Punkt 7a): ein Client meldet "ich will zu Spiel
// (app, token), von Adresse ip6, Port port"; der Host fragt alle 3 s nach
// (a=knocks, zaehlt auch als Lebenszeichen) und schickt jedem Klopfer ein
// paar Pakete, das oeffnet die Firewall seines Routers fuer diese Adresse.
// Klopfer gelten 30 s, hoechstens 16 je Spiel; die Abfrage leert die Liste.
//
// ip ist die IPv4-Adresse des Hosts, ip6 seine IPv6-Adresse; leer, wo eine
// fehlt (NETWORK.md, IPv6 Punkt 4). Kommt die Anmeldung ueber IPv4, sieht der
// Server die IPv6-Adresse des Hosts nie: der Host nennt sie selbst (ip6=),
// angenommen wird nur eine globale (2000::/3). Kommt die Anmeldung ueber
// IPv6, gilt die Absenderadresse und ip6= nicht. Die Spalte ip haelt immer
// die Absenderadresse (fuer die Grenze je IP), ip6 nur die angegebene.
//
// map4 ist die oeffentliche IPv4-Adresse mit Port, unter der der Spielport
// des Hosts hinter seinem NAT erscheint; der Host erfaehrt sie von einem
// STUN-Server (NETWORK.md, "IPv4 durch NAT", Punkt 5). Ein Client klopft mit
// seiner eigenen Abbildung (ip4= und port=); der Host schickt ihr Pakete, das
// oeffnet seinen NAT, waehrend der Client JOIN an map4 schickt (Hole
// Punching). Angenommen wird nur eine oeffentliche IPv4-Adresse. Die Spalte
// ip6 der Tabelle knocks haelt die Adresse eines Klopfers in beiden Familien.
//
// Berichte (a=report, NetGameReport; samples/netchat/KONZEPT.md): ein anonymer
// Text wird an reports.log angehaengt, mit Trennzeile, Tag, App und Protokoll,
// aber ohne IP-Adresse und ohne Uhrzeit. Die IP steht nur eine Stunde in der
// Tabelle report_hits, fuer die Grenze je Stunde. .htaccess sperrt *.log; die
// Datei holt der Betreiber per FTP. REPORTS_FILE = '' schaltet Berichte ab.

const DB_FILE    = __DIR__ . '/games.sqlite';
const EXPIRE     = 90;     // Sekunden ohne Lebenszeichen, dann faellt ein Eintrag weg
const MAX_PER_IP = 8;      // Eintraege je Absender-IP
const MAX_TEXT   = 64;     // Laenge von Name und Kennung
const RATE       = 60;     // Anfragen je IP und Minute
const TRUST_PROXY = false; // true: Absender-IP aus X-Forwarded-For (nur hinter eigenem Proxy)
const KNOCK_TTL  = 30;     // Sekunden, die ein Klopfer auf die Abfrage des Hosts wartet
const MAX_KNOCKS = 16;     // offene Klopfer je Spiel
const REPORTS_FILE = __DIR__ . '/reports.log'; // '' schaltet a=report ab
const MAX_REPORT = 16384;  // Bytes je Bericht
const REPORTS_PER_HOUR = 5; // Berichte je IP und Stunde
const MAX_REPORTS_FILE = 5242880; // groesser: err full

header('Content-Type: text/plain; charset=utf-8');
header('Cache-Control: no-store');

function clean($t) {
    $t = trim(preg_replace('/\s+/u', ' ', (string)$t));
    return mb_substr($t, 0, MAX_TEXT, 'UTF-8');
}

function number($t, $low, $high, $default) {
    if (!preg_match('/^\d+$/', (string)$t)) return $default;
    $v = (int)$t;
    return ($v >= $low && $v <= $high) ? $v : $default;
}

function is_ip6($t) {
    return filter_var($t, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6) !== false;
}

// ip6= des Hosts: eine globale IPv6-Adresse (2000::/3), sonst ''
function ip6_param($t) {
    $t = strtolower(trim((string)$t));
    if (!is_ip6($t)) return '';
    $b = inet_pton($t);
    return ($b !== false && (ord($b[0]) & 0xE0) === 0x20) ? inet_ntop($b) : '';
}

// Oeffentliche IPv4-Adresse (nicht privat, Loopback, Carrier-NAT, Link-local,
// Multicast); sonst ''
function ip4_param($t) {
    $t = trim((string)$t);
    if (filter_var($t, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) === false) return '';
    $p = array_map('intval', explode('.', $t));
    $local = $p[0] === 0 || $p[0] === 10 || $p[0] === 127 || $p[0] >= 224 || ($p[0] === 172 && ($p[1] & 0xF0) === 16) ||
             ($p[0] === 192 && $p[1] === 168) || ($p[0] === 100 && ($p[1] & 0xC0) === 64) || ($p[0] === 169 && $p[1] === 254);
    return $local ? '' : $t;
}

// map4= des Hosts: "ip:port" mit oeffentlicher IPv4, sonst ''
function map4_param($t) {
    if (!preg_match('/^([0-9.]+):([0-9]+)$/', trim((string)$t), $m) || ip4_param($m[1]) === '') return '';
    $port = number($m[2], 1, 65535, null);
    return $port === null ? '' : $m[1] . ':' . $port;
}

function param($k) {
    if (isset($_POST[$k])) return (string)$_POST[$k];
    if (isset($_GET[$k])) return (string)$_GET[$k];
    return '';
}

$ip = $_SERVER['REMOTE_ADDR'] ?? '';
if (TRUST_PROXY && !empty($_SERVER['HTTP_X_FORWARDED_FOR']))
    $ip = trim(explode(',', $_SERVER['HTTP_X_FORWARDED_FOR'])[0]);
if (strpos($ip, '::ffff:') === 0) $ip = substr($ip, 7);

try {
    $db = new PDO('sqlite:' . DB_FILE);
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->exec('PRAGMA busy_timeout = 3000');
    $db->exec('CREATE TABLE IF NOT EXISTS games (
        gkey TEXT PRIMARY KEY, app TEXT, name TEXT, ip TEXT, port INTEGER,
        players INTEGER, v TEXT, token INTEGER, seen INTEGER)');
    $db->exec('CREATE TABLE IF NOT EXISTS hits (ip TEXT, t INTEGER)');
    $db->exec('CREATE TABLE IF NOT EXISTS knocks (gkey TEXT, ip6 TEXT, port INTEGER, t INTEGER)');
    $db->exec('CREATE TABLE IF NOT EXISTS report_hits (ip TEXT, t INTEGER)');
    // Spalte ip6 (seit Protokoll 3) auch in einer schon bestehenden Datenbank
    $cols = $db->query('PRAGMA table_info(games)')->fetchAll(PDO::FETCH_COLUMN, 1);
    if (!in_array('ip6', $cols, true)) $db->exec("ALTER TABLE games ADD COLUMN ip6 TEXT DEFAULT ''");
    // Spalte map4 (Hole Punching, NETWORK.md "IPv4 durch NAT") ebenso
    if (!in_array('map4', $cols, true)) $db->exec("ALTER TABLE games ADD COLUMN map4 TEXT DEFAULT ''");
} catch (Exception $e) {
    echo "err database\n";
    exit;
}

$now = time();
$db->prepare('DELETE FROM games WHERE seen < ?')->execute([$now - EXPIRE]);
$db->prepare('DELETE FROM hits WHERE t < ?')->execute([$now - 60]);
$db->prepare('DELETE FROM knocks WHERE t < ?')->execute([$now - KNOCK_TTL]);
$db->prepare('DELETE FROM report_hits WHERE t < ?')->execute([$now - 3600]);
$db->prepare('INSERT INTO hits (ip, t) VALUES (?, ?)')->execute([$ip, $now]);
$q = $db->prepare('SELECT COUNT(*) FROM hits WHERE ip = ?');
$q->execute([$ip]);
if ((int)$q->fetchColumn() > RATE) { echo "err busy\n"; exit; }

switch (param('a')) {
case 'list':
    $app = mb_strtolower(clean(param('app')), 'UTF-8');
    $v = param('v');
    $q = $db->prepare('SELECT name, ip, port, players, token, ip6, map4 FROM games WHERE app = ? AND (? = \'\' OR v = ?)');
    $q->execute([$app, $v, $v]);
    foreach ($q->fetchAll(PDO::FETCH_NUM) as $row) {
        if (is_ip6($row[1])) { $row[5] = $row[1]; $row[1] = ''; }   // Anmeldung ueber IPv6
        echo implode("\t", [$row[0], $row[1], $row[2], $row[3], $row[4], (string)$row[5], (string)$row[6]]), "\n";
    }
    break;

case 'host':
    $port = number(param('port'), 1, 65535, null);
    if ($port === null) { echo "err port\n"; break; }
    $q = $db->prepare('SELECT COUNT(*) FROM games WHERE ip = ?');
    $q->execute([$ip]);
    if ((int)$q->fetchColumn() >= MAX_PER_IP) { echo "err limit\n"; break; }
    $key = bin2hex(random_bytes(16));
    $db->prepare('INSERT INTO games (gkey, app, name, ip, port, players, v, token, seen, ip6, map4) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
       ->execute([$key, mb_strtolower(clean(param('app')), 'UTF-8'), clean(param('name')), $ip, $port,
                  number(param('players'), 0, 65535, 0), clean(param('v')),
                  number(param('token'), 0, 4294967295, 0), $now,
                  is_ip6($ip) ? '' : ip6_param(param('ip6')), map4_param(param('map4'))]);
    echo "ok $key\n";
    break;

case 'beat':
    $players = number(param('players'), 0, 65535, null);
    $map4 = map4_param(param('map4'));
    $q = $db->prepare('UPDATE games SET seen = ?, players = COALESCE(?, players), map4 = CASE WHEN ? = \'\' THEN map4 ELSE ? END WHERE gkey = ?');
    $q->execute([$now, $players, $map4, $map4, param('key')]);
    echo $q->rowCount() ? "ok\n" : "err gone\n";
    break;

case 'bye':
    $db->prepare('DELETE FROM games WHERE gkey = ?')->execute([param('key')]);
    $db->prepare('DELETE FROM knocks WHERE gkey = ?')->execute([param('key')]);
    echo "ok\n";
    break;

case 'knock':
    $token = number(param('token'), 1, 4294967295, 0);
    $q = $db->prepare('SELECT gkey FROM games WHERE app = ? AND token = ? AND token > 0 LIMIT 1');
    $q->execute([mb_strtolower(clean(param('app')), 'UTF-8'), $token]);
    $gkey = $q->fetchColumn();
    if ($gkey === false) { echo "err gone\n"; break; }
    // ip4=: die Abbildung des Clients aus STUN (Hole Punching), nur oeffentlich.
    // Sonst IPv6: ueber IPv6 gilt die Absenderadresse, sonst die angegebene,
    // wenn sie global ist
    if (param('ip4') !== '') {
        $ip6 = ip4_param(param('ip4'));
        if ($ip6 === '') { echo "err ip4\n"; break; }
    } else {
        $ip6 = is_ip6($ip) ? $ip : ip6_param(param('ip6'));
        if ($ip6 === '') { echo "err ip6\n"; break; }
    }
    $port = number(param('port'), 1, 65535, null);
    if ($port === null) { echo "err port\n"; break; }
    $q = $db->prepare('SELECT COUNT(*) FROM knocks WHERE gkey = ?');
    $q->execute([$gkey]);
    if ((int)$q->fetchColumn() >= MAX_KNOCKS) { echo "err limit\n"; break; }
    $db->prepare('INSERT INTO knocks (gkey, ip6, port, t) VALUES (?, ?, ?, ?)')->execute([$gkey, $ip6, $port, $now]);
    echo "ok\n";
    break;

case 'knocks':
    // zaehlt auch als Lebenszeichen; leert die Klopfer des Spiels
    $q = $db->prepare('UPDATE games SET seen = ? WHERE gkey = ?');
    $q->execute([$now, param('key')]);
    if (!$q->rowCount()) { echo "err gone\n"; break; }
    $q = $db->prepare('SELECT ip6, port FROM knocks WHERE gkey = ?');
    $q->execute([param('key')]);
    $rows = $q->fetchAll(PDO::FETCH_NUM);
    $db->prepare('DELETE FROM knocks WHERE gkey = ?')->execute([param('key')]);
    echo "ok\n";
    foreach ($rows as $row) echo $row[0], "\t", $row[1], "\n";
    break;

case 'report':
    // anonymer Bericht: anhaengen ohne IP und ohne Uhrzeit, nur mit dem Tag
    if (REPORTS_FILE === '') { echo "err off\n"; break; }
    $q = $db->prepare('SELECT COUNT(*) FROM report_hits WHERE ip = ?');
    $q->execute([$ip]);
    if ((int)$q->fetchColumn() >= REPORTS_PER_HOUR) { echo "err busy\n"; break; }
    $text = str_replace(["\r\n", "\r"], "\n", param('text'));
    // Steuerzeichen ausser Zeilenumbruch und Tab entfernen; kein gueltiges
    // UTF-8: Bytes ueber 127 als ? (Netchat schickt reines ASCII)
    $text = preg_replace('/[\x00-\x08\x0B-\x1F\x7F]/', '', $text);
    if (!mb_check_encoding($text, 'UTF-8')) $text = preg_replace('/[\x80-\xFF]/', '?', $text);
    if (trim($text) === '') { echo "err empty\n"; break; }
    if (strlen($text) > MAX_REPORT) { echo "err too large\n"; break; }
    clearstatcache();
    if (is_file(REPORTS_FILE) && filesize(REPORTS_FILE) > MAX_REPORTS_FILE) { echo "err full\n"; break; }
    $app = mb_strtolower(clean(param('app')), 'UTF-8');
    if ($app === '') $app = '-';
    $block = '==== report received ' . gmdate('Y-m-d') . ', app ' . $app . ', protocol '
           . number(param('v'), 0, 999999, 0) . " ====\n" . rtrim($text, "\n") . "\n\n";
    if (file_put_contents(REPORTS_FILE, $block, FILE_APPEND | LOCK_EX) === false) { echo "err write\n"; break; }
    $db->prepare('INSERT INTO report_hits (ip, t) VALUES (?, ?)')->execute([$ip, $now]);
    echo "ok\n";
    break;

default:
    echo "err action\n";
}
