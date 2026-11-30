# Test-Chat für das Network-Update – Konzept

Stand: 2026-11-20 · Entscheidungen 1–11 vom Nutzer getroffen (Abschnitt „Entscheidungen“),
C1–C4 fertig (Programm `netchat.bb`), von C5 der Teil in `listserver.js`.
Arbeitstitel: **Netchat**.

Zeichen: **✔ entschieden** · **◇ Vorschlag** · **? offen**

## Zweck

Paket 6.7 verlangt einen echten Versuch über zwei Anschlüsse: Ein Rechner hinter Carrier-NAT
hostet, ein anderer Anschluss tritt über IPv6 bei (NETWORK.md, Abschnitt „IPv6“). Ein Laptop am
Hotspot oder ein einzelner Tester prüft genau einen Anschluss und ist schwer zu organisieren.

Stattdessen ✔ ein kleiner Chat, den sich jeder herunterladen kann (Idee des Nutzers,
2026-11-17): ein einziger Raum, wer das Programm startet, ist drin. Das Programm schreibt einen
Bericht, den der Tester schickt oder im BLTZNXT-Discord postet. So kommen viele Anschlüsse
zusammen: verschiedene Router und Anbieter, nur IPv4, IPv6, Carrier-NAT. Genau diese Mischung
erwartet das Network-Update nach dem Release.

Nebenbei ist der Chat ein Beispielprogramm für die Net-Befehle (`samples/netchat/`).

Leitlinie ✔: **vollkommen barrierefrei** – sonst testet es niemand. Ein Doppelklick genügt;
keine Installation, keine Einstellung, kein Konto, keine Frage, die man verstehen muss.

## Ablauf für den Tester

1. ZIP herunterladen, auspacken, `netchat.exe` doppelklicken.
2. Windows fragt womöglich zweimal (siehe „Hürden, die bleiben“). Die Anleitung nennt beides kurz;
   die Tester kennen die Meldungen (Nutzer 2026-11-23, keine Bilder).
3. Ein kurzer Startbildschirm: was der Test ist, was übertragen wird (Datenschutz, ein Absatz),
   ein vorgeschlagener Name (zufällig, etwa „Tester-4821“), den man ändern kann. Enter startet.
4. Der Chat: oben die Nachrichten, rechts die Teilnehmer, unten die Eingabezeile, ganz unten eine
   Statuszeile („verbunden – 5 im Raum“ / „du bist Host“ / „suche Raum …“).
5. Esc beendet. Danach zeigt das Programm die Zusammenfassung des Berichts und darunter:
   „Enter: Bericht anonym an bltznxt.com senden · Esc: nicht senden“. Nach dem Senden kurz
   „Danke!“, dann ist das Programm zu. Der Bericht liegt zusätzlich als Datei neben der EXE.

Auch wer gleich wieder schließt oder nie jemanden trifft, hat einen nützlichen Bericht: „allein,
niemand erreichbar“ ist ein Messergebnis.

## Raumlogik

Es gibt ✔ einen Raum. Technisch ist er ein Net-Spiel mit eigener Programmkennung
(`NetGameApp "netchat"`) beim Listen-Server auf bltznxt.com.

◇ Beim Start:

1. `FindNetGames` (LAN und Listen-Server).
2. Alle gefundenen Räume der Reihe nach probieren, größter zuerst (`JoinNetGame` mit
   `NetGameIP$`; das Klopfen läuft dabei von selbst). Der erste, der klappt, gilt.
3. Klappt keiner: selbst hosten (`HostNetGame "Netchat"`).

Folge: Erreicht ein Neuer den Host nicht – etwa nur mit IPv4 zu einem Host hinter Carrier-NAT –
macht er einen zweiten Raum auf. Das ist Absicht, denn es ist selbst ein Messergebnis, und der
Bericht hält fest, welcher Raum warum nicht erreichbar war.

◇ Zusammenführen: Wer allein in seinem eigenen Raum sitzt, sucht alle 60 s erneut und tritt
einem anderen erreichbaren Raum bei (`StopNetGame`, dann Schritt 2). So bleiben nicht dauerhaft
viele Ein-Personen-Räume übrig.

Geht der Host, übernimmt der älteste Teilnehmer (Host-Migration). Ist er von außen nicht
erreichbar, zerfällt der Raum für manche; auch das steht im Bericht.

Rolle des Entwicklers ✔: Der Nutzer startet den Chat zu Testbeginn als Erster auf seinem
Rechner und lässt ihn laufen, solange der Test dauert. Dann hostet ein Rechner hinter
Carrier-NAT – genau der Fall aus 6.7 –, kein Tester ist allein, und jeder Beitritt über IPv6
nach Klopfen ist der gesuchte Beweis.

Damit der Host-Rechner tagelang durchhält, ◇ hält Netchat als Host den Rechner wach (✔ Entscheidung 9:
kommt erst mit C6/C7, braucht einen neuen Laufzeitbefehl)
(Energiesparen aus, solange es läuft; Bildschirm darf aus) und erholt sich selbst: Verliert der
Host die Anmeldung beim Listen-Server, meldet er sich neu an (das tut die Laufzeit schon).
Startet der Rechner neu, übernimmt ein Tester per Host-Migration; startet der Nutzer Netchat
wieder, tritt er dem größten Raum bei.

## Der Bericht

### Diagnose-Log in der Laufzeit

Was der Bericht braucht, schreibt die Laufzeit heute nur verstreut auf stderr oder gar nicht.
◇ Neu in `bb_net.h`: eine Einstellung `log = datei` (`.net`-Datei) bzw. `BLTZNXT_NET_LOG`, die
Ereignisse des Netzcodes mit Zeit seit Programmstart in eine Datei schreibt. Das hilft auch
später beim Support, unabhängig vom Chat. Netchat schaltet sie ein.

Ereignisse:

| Ereignis | Beispiel |
|---|---|
| Version, System | `BLTZNXT 0.8.0, Windows 10.0.26200` |
| Eigene Adressen, als Klasse | `IPv4: privat (LAN) · IPv6: global` |
| Sockets | `Client IPv4+IPv6, Spielport IPv4+IPv6` |
| UPnP | `UPnP: Router weitergeleitet, eigene Adresse Carrier-NAT` |
| Listen-Server | `angemeldet in 0,4 s, ip6 gemeldet` / `Liste: 3 Räume (2 mit IPv6)` |
| Beitritt je Adresse | `Beitritt Raum 1: IPv6 nach Klopfen 3,1 s ✓ · IPv4 keine Antwort` |
| Klopfen | `geklopft: angenommen` / Host: `2 Klopfer beantwortet` |
| Sitzung | `Host-Migration: neuer Host über IPv4 erreicht` / `Verbindung verloren nach 12 min` |
| Ende | `Dauer 14 min, höchstens 6 im Raum, 3 Räume gesehen` |

### Datenschutz im Bericht ✔ (Grundsatz)

Der Bericht soll bedenkenlos öffentlich im Discord stehen können. Deshalb:

- **keine Adressen und keine Ports fremder Rechner**, auch nicht gekürzt. Adressen erscheinen
  nur als Klasse: IPv4 privat / Carrier-NAT (100.64.0.0/10) / öffentlich; IPv6 global /
  link-local / keine.
- **keine Namen** anderer Teilnehmer, **kein Chat-Inhalt** – nur Zahlen (wie viele im Raum).
- Zeiten relativ zum Programmstart; das Datum des Tests ohne Uhrzeit.

Oben steht eine Zusammenfassung von fünf Zeilen (das, was man im Discord liest), darunter die
Ereignisliste.

### Wie die Berichte ankommen ✔

Über bltznxt.com (Entscheidung 3): `games.php` bekommt eine Aktion `a=report` und hängt jeden
Bericht an eine Datei an, die der Nutzer vom Webspace holt und weitergibt. Für den Tester ist
das ein Tastendruck.

◇ Einzelheiten:

| Punkt | Vorschlag |
|---|---|
| Aufruf | `POST a=report&app=netchat&v=<Protokoll>&text=<Bericht>` → `ok` oder `err <grund>` |
| Datei | `reports.log` neben `games.php`, je Bericht ein Block mit Trennzeile und Eingangsdatum (Tag, ohne Uhrzeit) |
| Keine Absenderdaten | Der Server schreibt **keine** IP-Adresse und keine Uhrzeit dazu; der Bericht ist schon anonym (siehe oben). Die IP steht nur kurz in der Tabelle `hits` für die Grenze je Minute, wie bei jeder Anfrage |
| Schutz | `.htaccess` sperrt `*.log` wie `*.sqlite`; die Datei holt nur der Nutzer per FTP oder Dateimanager des Webspace |
| Grenzen | Bericht höchstens 16 KB; höchstens 5 Berichte je IP und Stunde; ist `reports.log` größer als 5 MB, `err full` |
| Inhalt prüfen | Steuerzeichen außer Zeilenumbruch und Tab werden entfernt; der Server prüft nicht, ob Adressen drinstehen (das verhindert der Client) |
| Gleiche Fassung im Prüfstand | `listserver.js` bekommt `a=report` ebenso (Datei per `--reports <pfad>`), damit die Testreihe den Weg prüft |
| Nicht gesendet | Wird Netchat hart beendet oder sendet nicht (keine Verbindung), bleibt der Bericht als Datei liegen; ◇ beim nächsten Start bietet Netchat an, ihn nachzureichen |

Gesendet wird nur nach Enter auf die Frage am Ende; der Startbildschirm sagt vorher, dass am Ende
ein anonymer Bericht angeboten wird und was drinsteht.

## Oberfläche

◇ Ein Fenster, 1024×640, kein Vollbild (dann stört weder Fokuswechsel noch Auflösung). Gut lesbare Schrift, hoher Kontrast,
keine Farbe als einzige Information (Status auch als Text). Alles mit der Tastatur: tippen,
Enter sendet, Esc beendet. Maus nur zum Scrollen.

Sprache ✔ (Entscheidung 5): Deutsch und Englisch nach Systemsprache, Bericht immer englisch,
damit er überall lesbar ist. ✔ Die Systemsprache liefert `SystemProperty("language")` (Entscheidung 8,
2026-11-20): `"de"`, `"en"` …, unter Windows aus `GetUserDefaultUILanguage`, unter Linux aus
`LC_ALL`/`LC_MESSAGES`/`LANG`. `CallDLL` ist in BLTZNXT nur ein Stub, daher kein Aufruf per DLL.

## Missbrauch

Ein offener Raum mit Fremden zieht früher oder später Spam oder Beleidigungen an.

- ◇ Nachrichten höchstens 200 Zeichen, höchstens eine je Sekunde (im Programm, beim Senden).
- ◇ Namen höchstens 16 Zeichen, nur Buchstaben, Ziffern, `-` und `_`.
- ◇ „Ignorieren“ per Klick auf einen Namen (nur auf dem eigenen Rechner).
- ✔ Freitext mit diesen Grenzen (Entscheidung 2).
- ◇ Nach dem Test (siehe „Testzeit“) bleibt der Chat als Beispielprogramm im Repository, ohne
  öffentlichen Raum.

Sicherheit: Der Netzcode nimmt im Test Pakete von Fremden aus dem Internet an. Der Leser in
`bb_net.h` prüft jede Länge (`bb_NetR_`); vor dem Test ◇ einmal gezielt mit kaputten und zu
großen Paketen beschießen (Prüfstand), damit ein fremdes Paket kein Programm abstürzen lässt.

## Hürden, die bleiben

- **SmartScreen**: Windows warnt vor einer unsignierten EXE („Der Computer wurde durch Windows
  geschützt“ → „Weitere Informationen“ → „Trotzdem ausführen“). Lässt sich nur mit einem
  Code-Signatur-Zertifikat vermeiden. Die Anleitung nennt es in zwei Sätzen.
- **Windows-Firewall**: Beim ersten Start fragt Windows, ob das Programm Verbindungen annehmen
  darf. Wer ablehnt, kann trotzdem beitreten, nur nicht hosten – der Bericht vermerkt, dass der
  Spielport von außen nicht ankam.
- **Virenscanner** melden selbstgebaute EXEs gelegentlich fälschlich. ◇ Prüfsumme (`.sha256`)
  dazulegen wie bei den Releases.

## Verteilung

◇ ZIP mit `netchat.exe`, den SDL-DLLs, `LIESMICH.txt` (Deutsch) und `README.txt` (Englisch),
ohne Bilder: SmartScreen und Firewall kennen die Tester (Nutzer 2026-11-23). ✔ **Download nur von bltznxt.com, nicht über GitHub**
(Nutzer 2026-11-23): Der Nutzer lädt `netchat.zip` und `netchat.zip.sha256` auf seinen
Webspace hoch, der Link steht im Discord und auf der Website. Kein Themenbild
(Nutzer 2026-11-23, ändert Entscheidung 7).

## Testzeit ✔

Der Test läuft, bis der Nutzer `games.php` umbenennt (Entscheidung 4). Dann ist der Vermittler
nicht mehr erreichbar, und niemand findet den Raum mehr. Der Nutzer startet den Test auf seinem
Rechner und lässt ihn laufen; damit ist immer mindestens ein Host im Raum.

◇ Netchat erkennt das Ende und sagt es freundlich: Antwortet bltznxt.com mit HTTP 404 (Datei
weg), zeigt der Startbildschirm „Der Test ist beendet – danke fürs Mitmachen!“ statt einen
eigenen Raum zu eröffnen. Kommt gar keine Antwort, heißt es „bltznxt.com nicht erreichbar –
Internetverbindung prüfen“, denn das kann auch am Tester liegen. Dafür braucht das Programm den
HTTP-Status der letzten Abfrage beim Listen-Server. ◇ Neuer Befehl `NetGameServerStatus()`:
200 bei Erfolg, den HTTP-Fehler (etwa 404), 0 ohne Antwort. Er nützt jedem Spiel mit eigenem
Suchdialog, nicht nur Netchat; mit C1 zu bauen.

## Wann 6.7 als erledigt gilt

◇ Mindestens ein Bericht zeigt: Beitritt über IPv6 nach Klopfen in einen Raum, dessen Host hinter
Carrier-NAT sitzt. Dazu eine Übersicht aller Berichte in NETWORK.md: wie viele Anschlüsse mit
IPv6, mit Carrier-NAT, mit erfolgreichem UPnP, wie viele Beitritte über welche Familie geklappt
haben und welche Fälle scheiterten. Was dabei auffällt, wird als BUG-Eintrag in die Buglist.

## Arbeitspakete

| # | Paket | Fertig, wenn |
|---|---|---|
| C1 ✅ | Diagnose-Log in der Laufzeit (`log =`, `BLTZNXT_NET_LOG`, Befehl `NetGameLog`), Adressklassen, keine Adressen im Text; Befehl `NetGameServerStatus()` – **erledigt 2026-11-17**, Fall `tests/net/netlog` | Test in `tests/net/` liest das Log eines Falls und findet die Ereignisse, aber keine Adresse |
| C2 ✅ | Prüfstand gegen kaputte Pakete | Fall, der zufällige und zu große Pakete an Host und Client schickt; beide laufen weiter – **erledigt 2026-11-17**: `tests/net/fuzz.js` und Fall `fuzz` (rund 70 000 Pakete an den Host, 30 000 an den Client, über 127.0.0.1 und ::1, Startwerte 1–3 grün); dazu Grenzen in `bb_net.h` gegen Speicherüberlauf (Empfangsfenster 4096, Nachricht 16 MB, 32 halbe unzuverlässige Nachrichten, 64 Programme, 4096 Spieler, 256 Funde, Name 1024 Byte, Warteschlange 64 MB), beim Host Spielerkennung passend zum Absender; zu weit vorausliegende Pakete werden nicht mehr bestätigt, und der Sender bleibt im Empfangsfenster (sonst scheiterte `reliable` bei 20 % Verlust) |
| C3 ✅ | Netchat: Startbildschirm, Raumlogik, Chat, Teilnehmer, Status | Zwei bis drei Programme über 127.0.0.1 und ::1 im Prüfstand; von Hand mit Tastatur bedienbar – **erledigt 2026-11-20**, siehe „Stand C3“ |
| C4 ✅ | Bericht: Zusammenfassung + Ereignisse, Datei neben der EXE, Frage am Ende, Senden, Nachreichen beim nächsten Start | Bericht eines Laufs enthält keine Adresse, keinen Namen, keinen Chat-Text – **erledigt 2026-11-20**, siehe „Stand C4“ |
| C5 | Listen-Server: `a=report` in `games.php` (`listserver.js` schon mit C4, Entscheidung 11), `.htaccess` sperrt `*.log` | Test gegen `listserver.js` (Bericht kommt an, ohne IP; Grenzen); `games.php` auf bltznxt.com per curl |
| C6 | Paket: ZIP, LIESMICH/README, `.sha256`, Download auf bltznxt.com (nicht GitHub) | Auf einem frischen Windows-Konto: Doppelklick bis Chat ohne weitere Hilfe |
| C7 | Test starten (Nutzer hostet), laufen lassen, `games.php` umbenennen, Berichte auswerten in NETWORK.md, 6.7 abhaken | Siehe „Wann 6.7 als erledigt gilt“ |

## Entscheidungen (vom Nutzer 2026-11-17)

| # | Frage | Entscheidung |
|---|---|---|
| 1 | Name des Programms | ✔ „Netchat“ als Arbeitstitel; für die Ankündigung ein Name mit BLTZNXT-Bezug |
| 2 | Freitext oder vorgefertigte Nachrichten? | ✔ Freitext mit Grenzen (200 Zeichen, 1/s) und „Ignorieren“ |
| 3 | Wie kommen die Berichte an? | ✔ Über bltznxt.com: `games.php` schreibt die Berichte in eine Datei, die der Nutzer weitergibt |
| 4 | Testzeit | ✔ Läuft, bis der Nutzer `games.php` umbenennt; der Nutzer startet den Test und lässt seinen Rechner laufen |
| 5 | Sprache der Oberfläche | ✔ Deutsch/Englisch nach Systemsprache, Bericht englisch |
| 6 | Räume zusammenführen (allein → alle 60 s neu suchen)? | ✔ Ja |
| 7 | Theming wie bei Releases (Bild vom Nutzer)? | ✔ ~~Ja~~ Nein, kein Themenbild (geändert 2026-11-23) |
| 8 | Systemsprache (2026-11-20) | ✔ `SystemProperty("language")` erweitern, kein neuer Befehl |
| 9 | Rechner wachhalten als Host (2026-11-20) | ✔ Später, mit C6/C7 |
| 10 | Wie sendet Netchat? (2026-11-20) | ✔ Neuer Befehl `NetGameReport(text$)`: `a=report` an den eingestellten Listen-Server, 1 bei `ok` |
| 11 | `a=report` in `listserver.js` schon mit C4? (2026-11-20) | ✔ Ja, damit der Prüfstand das Senden testet; `games.php`, `.htaccess` und curl bleiben C5 |

## Stand C3 (2026-11-20)

Programm: [netchat.bb](netchat.bb), ein Fenster 1024×640.

- **Startbildschirm**: Zweck, Datenschutz (ein Absatz, kündigt den anonymen Bericht an),
  Hinweis auf die Grenzen, Name mit Vorschlag `Tester-NNNN` (der erste Tastendruck ersetzt ihn;
  nur Buchstaben, Ziffern, `-`, `_`, bis 16 Zeichen). Enter startet, Esc beendet.
- **Raumlogik** wie oben: `FindNetGames` (1,5 s), nur Räume, deren Name mit „Netchat “ beginnt,
  größter zuerst, bei Gleichstand die kleinere Kennung; sonst `HostNetGame "Netchat <Kennung>"`
  (Kennung zufällig). Zusammenführen: Ein Host, der allein ist, sucht alle 60 s und wechselt in
  einen Raum mit mehr als einer Person oder in einen Ein-Personen-Raum mit kleinerer Kennung
  (so wechselt von zweien genau einer); klappt der Beitritt nicht, hostet er wieder.
  Ein Raum, dem der Beitritt misslang, wird beim Zusammenführen 10 min ausgelassen (oder bis
  sich seine Teilnehmerzahl ändert), siehe „Erste Rückmeldung“.
  Verbindung verloren (200): neu suchen.
- **Testende**: Liefert `NetGameServerStatus()` nach der Suche 404, zeigt Netchat „Der Test ist
  beendet – danke fürs Mitmachen!“ und eröffnet keinen Raum. Bei 0 (keine Antwort) hostet es
  trotzdem (im LAN geht es) und sagt im Verlauf und in der Statuszeile „bltznxt.com nicht
  erreichbar“.
- **Chat**: Verlauf mit Umbruch, Mausrad und Bild auf/ab scrollen; eigene Nachrichten hellblau,
  Hinweise grau, Warnungen orange, dazu immer der Text. Eingabe bis 200 Zeichen mit Zähler,
  höchstens eine Nachricht je Sekunde (sonst bleibt der Text stehen, Hinweis unten rechts).
  Fremde Namen und Texte werden bereinigt (Steuerzeichen raus, 200 bzw. 16 Zeichen, fremde
  Zeichen im Namen als `?`), weil ein verändertes Programm beliebige Bytes schicken kann.
- **Teilnehmer** rechts mit Anzahl; Klick auf einen Namen ignoriert ihn (nur auf diesem Rechner),
  noch ein Klick hebt es auf.
- **Statuszeile**: „Du bist Host – n im Raum“ / „Verbunden – n im Raum“, „– warte auf andere“,
  „– bltznxt.com nicht erreichbar“; während der Suche ein eigener Bildschirm „Suche Raum …“.
- Sprache: Deutsch bei `SystemProperty("language") = "de"`, sonst Englisch.
- Umlaute stehen als `Chr(…)` im Quelltext, damit die Datei reines ASCII bleibt.

**Selbsttest** ohne Fenster: `NETCHAT_AUTO=<Name>` (Schalter im Kopf von `netchat.bb`). Vier Fälle
in `tests/net/`, je über 127.0.0.1 und ::1, alle grün:

| Fall | Was er zeigt |
|---|---|
| `netchat` | Drei Programme über `listserver.js`: der erste hostet, die anderen finden den Raum über den Listen-Server und treten bei; jeder sieht die Nachrichten der anderen, Bert ignoriert Carl, Annas zweite Nachricht hält die Grenze 1/s zurück |
| `netchat_merge` | Zwei Programme starten gleichzeitig, beide hosten (eigene Ports); nach 3 s wechselt „Bert“ in Annas Raum (im Protokoll des Listen-Servers: zwei `host`, dann `bye` und `knock`), danach chatten beide |
| `netchat_over` | `listserver.js --gone` antwortet 404: Netchat meldet „test over“ |
| `netchat_dead` | Ein Raum steht in der Liste, sein Programm ist hart beendet: Anna scheitert einmal daran, hostet selbst und versucht es beim Zusammenführen (alle 1,5 s) nicht erneut (`joins failed 1`; Gegenprobe mit `NETCHAT_DEAD_MS=0` ergibt 2) |

**Fenster geprüft** 2026-11-20 mit simulierter Tastatur und Maus gegen ein zweites Netchat ohne
Fenster (127.0.0.1): Startbildschirm deutsch, Name ersetzt den Vorschlag, Beitritt, Teilnehmerliste
und Statuszeile, lange Nachricht mit Umlauten umbrochen und beim anderen unverändert angekommen,
Grenze 1/s (Hinweis, Text bleibt stehen), Klick ignoriert und hebt wieder auf, Host-Migration
zum Fenster („du bist jetzt Host“), Esc beendet ohne Meldung auf stderr.

Das Diagnose-Log (`NetGameLog`) schaltet erst C4 ein, zusammen mit dem Bericht.

## Stand C4 (2026-11-20)

Der Berichtsteil steht im Abschnitt „Bericht“ von [netchat.bb](netchat.bb) (eine Datei, weil ein
Include in einer eingebundenen Datei relativ zur Hauptdatei gesucht wird, wie in Blitz3D; die
Testfälle binden `netchat.bb` aus `tests/net/` ein).

- **Grundlage** ist das Diagnose-Log aus C1: Netchat schaltet es mit `NetGameLog` ein (Datei im
  Temp-Ordner, `netchat-net.log`; `BLTZNXT_NET_LOG` gewinnt). Davor stehen fünf Zeilen
  Zusammenfassung, nur mit Zahlen und Klassen:
  `Connection:` (Adressklassen, Sockets) · `Rooms:` (andere Räume gesehen, Beitritte mit Familie
  und Zeit des ersten, erfolglose Beitritte, wie oft gehostet) · `Hosting:` (Beitritte über IPv4
  und IPv6, UPnP) · `Room:` (höchstens n im Raum, Nachrichten gesendet/empfangen, Host-Migrationen,
  Verbindungsverluste) · `Duration:` (Dauer, wie das Programm endete, Antworten des Listen-Servers).
  Dann `Events (seconds since the start):` mit den Log-Zeilen. Bei sehr langen Läufen bleiben
  Anfang und Ende (höchstens 15 000 Zeichen).
- **Datei** `netchat-report.txt` neben der EXE (ist der Ordner schreibgeschützt: Temp-Ordner),
  während des Laufs alle 30 s neu geschrieben; daneben `netchat-report.unsent`, solange der
  Bericht weder gesendet noch abgelehnt ist. So hinterlässt auch ein hart beendetes Programm
  einen Bericht („still running when saved; the program did not end normally“).
- **Am Ende** (Esc): „Danke fürs Testen!“, die fünf Zeilen, „Enter: Bericht anonym an
  bltznxt.com senden · Esc: nicht senden“. Senden mit `NetGameReport`; danach „Danke!“, sonst
  „Senden hat nicht geklappt“ mit dem Pfad der Datei. Esc löscht nur die Marke, die Datei bleibt.
- **Nachreichen**: Liegt beim Start eine Marke, zeigt Netchat „Bericht vom letzten Mal“ mit der
  Zusammenfassung und fragt ebenso.
- **Laufzeit**: neuer Befehl `NetGameReport(text$)` (Entscheidung 10): `POST a=report&app=&v=&text=`
  an den eingestellten Listen-Server, wartet höchstens 10 s, 1 bei `ok`, sonst 0 und der Grund
  auf stderr; höchstens 16 KB. Das Log vermerkt „report: sent“ / „report: not sent (…)“.
- **`listserver.js`** (Entscheidung 11): `a=report` mit `--reports <datei>`, Block mit Trennzeile,
  Tag, App und Protokoll, ohne IP und Uhrzeit; 16 KB, 5 je IP und Stunde, `err full` ab 5 MB,
  Steuerzeichen außer Zeilenumbruch und Tab entfernt. Der Rumpf einer Anfrage darf dafür 64 KB
  haben (vorher 4 KB).

**Prüfstand**: Fall `tests/net/netchat_report` (127.0.0.1 und ::1, grün): Anna und Bert chatten und
senden ihre Berichte; Kai schreibt jede Sekunde mit und wird hart beendet, ein zweites Programm
mit demselben Namen reicht den Bericht beim Start nach. Ein Prüfprogramm liest `reports.log`:
drei Berichte mit Zusammenfassung und Ereignissen, einer davon „still running“, und keine
Adresse (`127.0.0.1`, `::1`, Port des Listen-Servers), kein Name, kein Chat-Text.

**Fenster geprüft** 2026-11-23 mit simulierter Tastatur gegen ein zweites Netchat ohne Fenster
und `listserver.js --reports` (127.0.0.1, deutsch): Endbildschirm mit den fünf Zeilen, Enter →
„Danke!“, Bericht kommt an (ohne Adresse, Namen, Chat-Text), Marke gelöscht. Listen-Server nicht
erreichbar → Hinweis im Chat und in der Statuszeile, Enter am Ende → „Senden hat nicht geklappt“
mit Pfad, Marke bleibt; nächster Start → „Bericht vom letzten Mal“, Enter sendet, danach
Startbildschirm. **Fund dabei, behoben:** Ein langer Pfad lief über den rechten Rand, weil `Para`
nur an Leerzeichen umbrach; jetzt trennt es ein zu breites Wort zeichenweise (wie der Verlauf).

## Stand C5 und C6 (2026-11-20, vorbereitet, nicht abgeschlossen)

**C5** – `games.php` kann `a=report` wie `listserver.js`: Anhängen an `reports.log` daneben
(`REPORTS_FILE`, `''` schaltet ab), Block mit Trennzeile, Tag (UTC), App und Protokoll, ohne IP
und Uhrzeit; 16 KB, 5 je IP und Stunde (Tabelle `report_hits`, Einträge nach einer Stunde
gelöscht), `err full` ab 5 MB, Steuerzeichen außer Zeilenumbruch und Tab entfernt, kein gültiges
UTF-8 → Bytes über 127 als `?`. `.htaccess` sperrt jetzt auch `*.log`. **Offen:** Auf diesem
Rechner gibt es kein PHP, also ist `games.php` ungeprüft. Der Nutzer lädt `games.php` und
`.htaccess` nach `bltznxt.com/live/` hoch; danach von Hand:
`curl -d "a=report&app=netchat&v=3&text=test" https://bltznxt.com/live/games.php` → `ok`,
`curl https://bltznxt.com/live/reports.log` → 403, sechster Bericht in einer Stunde → `err busy`.

**Geprüft 2026-11-23** (games.php vom Nutzer hochgeladen): Bericht 1–5 → `ok`, sechster →
`err busy`, `reports.log` → 403, `games.sqlite` → 403. Nicht live geprüft: `err too large` und
`err empty`, weil die Grenze je Stunde vorher greift (Reihenfolge im Code: busy, empty, too large,
full); dieselbe Logik ist in `listserver.js` im Prüfstand grün. In `reports.log` stehen fünf
Testblöcke „curl-test 1–5“, die der Nutzer vor dem Test löschen kann.

**C6** – vorbereitet: `LIESMICH.txt` und `README.txt` (Ablauf, SmartScreen, Firewall, was
übertragen wird, Grenzen), `paket.sh` baut `dist/netchat-test-1/netchat.zip` mit
`netchat.exe`, den beiden SDL-DLLs, den Texten (CRLF) und `netchat.zip.sha256`, nur lokal.
Bilder und Themenbild entfallen (Nutzer 2026-11-23). **Offen:** der Name für die
Ankündigung (Entscheidung 1), der Versuch auf einem frischen Windows-Konto, das Hochladen nach
bltznxt.com (macht der Nutzer, nicht GitHub) und das Wachhalten des Rechners (Entscheidung 9).

## Erste Rückmeldung (2026-11-24)

Ein Tester hinter einer Firmen-Firewall: Die Liste über HTTPS geht (6× beantwortet). Der Beitritt
in den einzigen anderen Raum (IPv4, er hat kein IPv6) bekommt keine Antwort, und bei ihm
antwortet kein UPnP. Ursache wahrscheinlich gesperrtes UDP 2350 (Firma) oder eine fehlende
Weiterleitung beim Host.

**Fund, behoben:** Das Zusammenführen hat jede Minute den eigenen Raum beendet, denselben
unerreichbaren Raum erneut versucht und dann neu gehostet („game stopped“, „join: no answer“,
„hosting“ im Minutentakt). Jetzt merkt sich Netchat misslungene Beitritte (`DeadRoom`) und lässt
den Raum beim Zusammenführen aus, bis `NETCHAT_DEAD_MS` (Vorgabe 10 min) vorbei ist oder sich
seine Teilnehmerzahl ändert. Die erste Suche und die Suche nach Verbindungsverlust versuchen
weiterhin alle Räume. Die Selbsttest-Zusammenfassung zeigt `joins failed n` (deshalb eine Zeile
mehr in `netchat_report/r.expected`: Kai findet dort den Raum seines hart beendeten Vorgängers).
Neuer Fall `netchat_dead`; alle fünf Netchat-Fälle über 127.0.0.1 und ::1 grün. **Offen:** Das
Testpaket muss neu gebaut und auf bltznxt.com hochgeladen werden.

## Runde 2 (vorbereitet 2026-11-28)

Anlass: In Runde 1 fanden ein Tester nur mit IPv4 und der Host des Nutzers (Carrier-NAT, nur über
IPv6 erreichbar) nicht zueinander. Seitdem hat BLTZNXT Hole Punching für IPv4 über öffentliche
STUN-Server (NETWORK.md, „IPv4 durch NAT“, S1–S5); am Anschluss des Nutzers gemessen:
`mapping stable`. Runde 2 soll zeigen, ob Hole Punching zwischen echten Anschlüssen klappt (S6)
und wie viele Anschlüsse einen symmetrischen NAT haben (dafür bräuchte es ein Relais).

Änderungen an Netchat:
- Kopf des Berichts: `(package 6.7, round 2)`, damit sich die Runden trennen lassen.
- Verbindungszeile mit der NAT-Klasse der ersten STUN-Messung (`; NAT: IPv4 public, mapping
  stable`), Raumzeile mit Beitritten über Hole Punching (`joined 2x (1x by hole punching)`).
- Ein Bericht je Lauf: `netchat-report-2026-11-28_1830.txt` statt einer Datei, die jeder Start
  überschreibt; die Startzeit (Ortszeit) steht auch in der Zeile „Duration“. So lassen sich der
  Bericht eines Testers und der des Hosts aus derselben Zeit nebeneinanderlegen. Die Marke
  `.unsent` nennt in ihrer ersten Zeile die Datei, die sie meint; eine Marke aus Runde 1 (dort
  steht ein Satz) gilt für `netchat-report.txt`. Im Selbsttest bleibt der feste Name.
- Seit Runde 1 außerdem: kein Raumwechsel im Minutentakt mehr (`DeadRoom`, „Erste Rückmeldung“).
- LIESMICH.txt/README.txt: Hinweis auf Runde 2, Dateiname des Berichts, STUN im Abschnitt
  „Was übertragen wird“.

Paket: `bash samples/netchat/paket.sh netchat-round-2` → `dist/netchat-round-2/`. Hochladen und
Ankündigen macht der Nutzer; sein eigener Host sollte die neue Fassung laufen lassen.

## Erste Berichte Runde 2 (2026-11-30)

Zwei Berichte kamen über Discord, zuerst aber nur als `netchat-report.unsent`: Die Marke hieß
wie der Bericht, und die Tester schickten sie statt der `.txt`. Beide Läufe endeten über das X
des Fensters („still running when saved“), also ohne Frage und ohne Versand.

- **A** (29.11., 21:22, 5 min): IPv4 privat, IPv6 global; Raum vom Listen-Server mit `map4`,
  Beitritt über IPv4 nach 0,1 s; 1 Nachricht gesendet, 0 empfangen. Auswertung in NETWORK.md
  („Erste Berichte aus Netchat-Runde 2“).
- **B** (30.11., 08:10, 51 min): IPv6 nur link-local, keine STUN-Antwort, kein UPnP; kein anderer
  Raum, eigener Raum blieb leer.

Änderungen daraus:
- Die Marke heißt `netchat-send-later.flag` und nennt nur noch den Dateinamen des Berichts. Der
  volle Pfad enthielt den Namen des Windows-Kontos, oft ein Klarname, und Tester posten die Marke
  weiter. Eine alte Marke (`.unsent`, voller Pfad oder Satz aus Runde 1) wird noch gelesen und
  dann gelöscht. „Senden hat nicht geklappt“ zeigt nur Dateinamen und Ort, keinen Pfad.
- Ab dem Chat fragt Windows beim Schließen über das X nach (zweite Angabe von `AppTitle`), auf
  dem Bericht-Bildschirm nicht mehr. LIESMICH/README: mit Esc beenden; die `.txt` posten, nicht
  die Marke; Nachreichen nur aus demselben Ordner.
- Hinweise im Chat: „Gerade ist niemand sonst online …“, wenn beim Hosten kein anderer Raum zu
  sehen war; als Host ohne STUN-Antwort und ohne globales IPv6 einmal „Dein Netz lässt
  anscheinend keine UDP-Verbindungen nach draußen zu …“ (Fall `netchat_reach`).
- Laufzeit: Beitritt über IPv4 sagt, ob die gelistete Adresse oder die STUN-Abbildung antwortete
  (Fall `join_via`).
