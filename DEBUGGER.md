# BLTZNXT — Debugger (Konzept)

Stand: 2026-12-06 · **Konzept, Entscheidungen getroffen** (Fragenkatalog am Ende, alle Empfehlungen
vom Nutzer übernommen 2026-12-06). Teil des „Debugger
Update“ 0.10.0, zusammen mit der vorab übersetzten Laufzeit ([SPEED.md](SPEED.md)) und dem Debugger
in der IDE ([ide/PLAN.md](ide/PLAN.md), P7). Laufzeit und IDE sind hier ein gemeinsames Konzept
(Nutzer 2026-12-06).

## Stand DB7 (2026-12-07) — Anleitung und Pakete, Release offen

- **Anleitung** [DEBUGGING.md](DEBUGGING.md) (englisch), auch für Autoren anderer Editoren. README und
  KNOWN_ISSUES sind nachgezogen, NETWORKING stand schon seit DB2.
- **Pakete** bringen die Anleitung mit, und ihre Prüfung baut ein Programm mit `-d` und erwartet Datei
  und Zeile. Testpakete `test2` für Windows und Linux gebaut und geprüft.
- **Release 0.10.0 vorbereitet:** Version, README samt Themenbild, Paket-Readmes, DEVLOG und der
  Entwurf der Release-Notes (`dist/RELEASE_NOTES_v0.10.0.md`). **Offen:** Rückmeldung zum Testpaket,
  die endgültigen Pakete mit Prüfsummen, Tag und Veröffentlichung.

## Fenstertest (2026-12-07) — IDE und Spiel im Wechsel

- **Geprüft** mit der echten IDE, einem Spiel mit Mausblick und echten Eingaben, auch mit der
  Windows-Vorgabe gegen Fokusklau (`ForegroundLockTimeout` 200000; auf dem Testrechner steht sie auf
  0): Beim Halt kommt die IDE nach vorn, die Tastatur ist im Editor, bei F10 bleibt sie vorn, bei
  „Weiter“ kommt das Spiel. Der gefangene Zeiger ist im Halt frei und sichtbar, danach wieder
  gefangen, ohne Sprung der Maus. 40 von 40 Prüfungen, Werkzeug in `build/fenster20261207/`.
- **Behoben:** Wer im Halt ein anderes Fenster anklickte, bekam bei „Weiter“ dieses statt des Spiels,
  denn die IDE gibt den Fokus an das nächste Fenster im Stapel. Das Spiel stellt sich jetzt vorher
  hinter die IDE (`"front": true` in `continue`, eine eigene Erweiterung).
- **Behoben:** Nach einem Laufzeitfehler gab die IDE den Fokus ab, obwohl das Programm endete. Sie
  bleibt jetzt vorn.
- **Nicht geprüft:** der Wechsel unter Linux. Dort stellt sich das Spiel nicht hinter die IDE.

## Stand DB6 (2026-12-06) — Überwachen, Mauszeiger, Gehe zur Definition

- **Überwachen:** dritte Ansicht rechts, zwischen Variablen und Aufrufliste. Ein Ausdruck kommt über
  das Feld darunter oder mit „Überwachen“ im Menü „Debug“ und im Rechtsklickmenü des Editors dazu
  (markierter Text oder der Ausdruck am Cursor). Doppelklick auf den Namen ändert ihn. Die Liste
  steht in `state.json` und gilt für alle Programme. Geht ein Ausdruck nicht, steht der Grund da.
- **Mauszeiger:** Im Halt zeigt er den Wert des Ausdrucks bis zum Wort darunter, in
  `a(i)\ziel\leben` über `ziel` also `a(i)\ziel`. Funktionen werden nie aufgerufen.
- **Gehe zur Definition:** F12, Strg+Klick oder das Menü „Bearbeiten“. Für Funktionen, Types und ihre
  Felder, Konstanten, Globale, Lokale, `Dim`-Felder und Labels; auf einer `Include`-Zeile öffnet es
  die Datei. Gesucht wird in der eigenen Datei, in den Includes und in den anderen offenen Dateien.
  Findet sich nichts, sagt es die Statusleiste. Das Suchen steht in
  `ide/src/extensions/language-blitz/definition.js`, ohne Monaco.
- **Tests:** Windows und Linux je 250 Unit-Tests und 285 Prüfungen der Oberfläche. Im vollen Lauf
  scheiterte eine, weil sie den neuen Eintrag im Menü „Bearbeiten“ noch nicht kannte; danach lief nur
  ihr Szenario noch einmal. Compiler und Laufzeit sind seit DB5 unverändert.

## Stand DB5 (2026-12-06) — Debugger in der IDE

- **Main-Prozess:** `ide/electron/debug-session.js` lauscht und spricht DAP (ohne Electron prüfbar),
  der Dienst `debug` hält die Sitzungen. `build` öffnet für F5 mit Debug eine Sitzung, bevor es baut.
- **Erweiterung `ide/src/extensions/debugger/`:** `session.js` (Ablauf, ohne Oberfläche),
  `breakpoints.js`, `editor.js` (alles mit Monaco), `views.js`.
- **Haltepunkte:** Klick an den Rand oder F9. Sie wandern beim Bearbeiten mit, stehen in `state.json`
  und nie in der `.bb`. Beim Start rücken sie auf die nächste Anweisung. Kennt das Programm die
  Stelle nicht, ist der Punkt hohl.
- **Menü „Debug“** mit F5 (nur im Halt: Weiter), F10, F11, Umschalt+F11, Anhalten und Beenden. Die
  Knöpfe stehen nur während einer Sitzung in der Symbolleiste.
- **Ansichten:** Variablen und Aufrufliste rechts, auch wenn die Leiste ausgeblendet ist. Sie kommen
  erst mit dem **ersten Halt** (im Entwurf: mit der Sitzung), sonst spränge das Fenster bei jedem F5.
  Das Debug-Log bleibt nach dem Ende stehen.
- **Variablen:** Aufgeklapptes bleibt über die Schritte offen, geänderte Werte sind hervorgehoben,
  Doppelklick ändert. Felder über 100 Einträge stehen in Blöcken.
- **Laufzeitfehler** stehen über ihrer Zeile, ohne Dialog.
- **Quelltext geändert:** Die Ansicht sagt es. Halt und Haltepunkte treffen trotzdem die richtige
  Zeile, solange nur an einer Stelle geändert wurde.
- **Eine Sitzung zur Zeit:** Ein zweites Programm löst das erste ab, das ohne Debugger weiterläuft.
- **Einstellung** `program.debugFullscreen`: Das Programm darf im Debugger ins Vollbild.
- **Nach vorn:** Beim Halt kommt die IDE nach vorn, bei „Weiter“ das Spiel, wenn es vorher vorn war.
  Windows erlaubt das nur, wenn das Programm zustimmt (`AllowSetForegroundWindow` in `bb_debug.cpp`).
- **Tests:** Windows und Linux je 243 Unit-Tests und 271 Prüfungen der Oberfläche in versteckten
  Fenstern, darunter eine ganze Debug-Sitzung; `tests/debug/` 32/32. Drei ältere Stellen im Test
  gingen von Windows aus (Pfadtrenner, `.exe`, „Recycle Bin“) und laufen jetzt auch unter Linux. Die
  volle Suite lief mit DB4; seitdem kam in der Laufzeit nur `AllowSetForegroundWindow` dazu.
  Der Wechsel zwischen der IDE und einem echten Spielfenster ist seit dem 07.12. geprüft (oben).

## Stand DB4 (2026-12-06) — Halten im echten Programm

- **Fenster:** Während des Halts holt der Hauptthread alle 15 ms die Fensternachrichten ab
  (`bb_halt_window_` in `bb_input.h`, über einen Haken aus `bb_debug.cpp`). Das Fenster bleibt
  verschiebbar; schließt man es, endet das Programm ohne Rückfrage. Was ohne `Flip` gezeichnet wurde,
  erscheint auch beim Einzelschritt.
- **Ton** steht, auch MIDI. **Tasten, Maus und Joystick:** Was während des Halts kommt, geht verloren,
  danach gilt alles als losgelassen. Ein versteckter oder gefangener Zeiger ist so lange frei.
- **Uhr:** `MilliSecs`, `CreateTimer`/`WaitTimer` und `Delay` stehen still. Weiter laufen
  `CurrentTime`, die Netzwerkuhr und ein Film (`OpenMovie`).
- **Vollbild:** Eine Sitzung läuft im Fenster und hält ohne Fokus nicht an; sonst wartete ein
  Einzelschritt aus der IDE auf den Fokus. `"fullscreen": true` in `launch` erlaubt das Vollbild.
- **Ausgabe:** Vor jedem Halt wird `Print` hinausgeschrieben, sonst stünde es noch im Puffer.
- **`WaitMouse`** ließ sich nicht anhalten, es schlief ohne Takt. Behoben.
- **Zugriffsfehler und Stapelüberlauf:** Der Hauptthread wartet nur, das Fenster reagiert dann nicht.
- **Linux:** Der Stapel für Fehlermeldungen wurde beim Beenden freigegeben, während das Programm noch
  darauf lief. Er bleibt jetzt bestehen und ist 256 KB groß.
- **Tests:** ein DAP-Fall mit `tests/debug/dap/halt.bb` (Uhr, Timer, `Delay`, Ton, Zeichnen), ohne
  sichtbares Fenster; auf dem Stand DB3 scheitert er. Windows und Linux 32/32 in `tests/debug/`.
  Fenstertest mit BLTZCRFT und Blox'n'Balls (je im Menü): sechs Sekunden angehalten, verschoben,
  fünf Einzelschritte, weiter, im Halt geschlossen. Beide Fenster antworteten immer, beide Programme
  endeten mit 0, Blox'n'Balls lief trotz Vollbild-Einstellung im Fenster. Einen gefangenen Zeiger hat
  erst der Test vom 07.12. erreicht. Volle Windows-Suite 549/549.

## Stand DB3 (2026-12-06) — Werte

- **`bb_debug_values.h`** (neu, nur für `bb_debug.cpp`): zeigen, aufklappen, ändern, Ausdrücke.
  Anfragen `scopes`, `variables`, `setVariable`, `evaluate`, nur während des Halts.
- **Bereiche:** `Local` je Aufruf (im Hauptprogramm dessen Variablen), `Global` mit den `Dim`-Feldern,
  `Constants`, `Types`. Leere Bereiche fehlen.
- **Schreibweise:** `tempo# = 2.5`, `name$ = "Bob"`, `weg.Gegner = Null`. Ein Objekt zeigt seine
  einfachen Felder gleich mit: `held.Gegner = {leben = 5, tempo# = 2.5, name$ = "Bob"}`. Ein Feld
  zeigt seine Grenzen wie im Quelltext: `welt = (3, 2)`, `a = [2]`.
- **Aufklappen auf Klick**, auch im Kreis. Felder und Objektlisten lassen sich blättern (`start`,
  `count`); ohne `count` kommen höchstens 10.000 Einträge. Ein String wird nach 10.000 Bytes
  abgeschnitten.
- **Ändern:** Zahlen (auch `$ff`, `%101`, `True`), Texte mit oder ohne Anführungszeichen, Objekte nur
  auf `Null`. Abgelehnte Eingaben ändern nichts. Konstanten sind fest; nach einem Laufzeitfehler
  lässt sich nur noch nachsehen.
- **Ausdrücke:** `held\ziel\leben`, `welt(x, y + 1)`, `a[i]`. Mehr als im Entwurf: Ein Index darf eine
  Summe oder Differenz sein, sonst zeigte der Mauszeiger über `a(i - 1)` nichts. Funktionen nie.
- **Tests:** drei DAP-Fälle mit `tests/debug/dap/werte.bb`, dazu Werte beim Laufzeitfehler.
  Windows und Linux 31/31 in `tests/debug/`. BLTZCRFT, vor der ersten Anweisung angehalten: 505
  Einträge gelesen, jede Variable und Konstante über ihren Namen noch einmal, alle gleich.
  Volle Windows-Suite 548/548.

## Stand DB2 (2026-12-06) — Verbindung, Haltepunkte, Schritte

- **`bb_debug.cpp`** (neu, drittes Mitglied von `libbltzrt.a`, nur in einem Debug-Bau gelinkt): der
  Debugger in der Laufzeit. `bb_json.h` ist der JSON-Leser aus dem glTF-Lader, jetzt für beide.
- **Verbindung:** Die IDE lauscht auf 127.0.0.1 und startet das Programm mit
  `BLTZNXT_DEBUG=<port>:<token>`. Das Programm verbindet sich, löscht die Variable, schreibt
  `BLTZNXT-DEBUG 1 <token>\r\n` und spricht danach DAP. Es wartet mit der ersten Anweisung auf
  `configurationDone`. Ohne die Variable oder ohne Gegenstelle läuft es einfach los.
- **Anfragen:** `initialize`, `launch`/`attach` (`stopOnEntry`), `setBreakpoints`,
  `setExceptionBreakpoints`, `configurationDone`, `threads`, `stackTrace`, `continue`, `next`,
  `stepIn`, `stepOut`, `pause`, `terminate`, `disconnect`.
- **Haltepunkte** rücken auf die nächste Anweisung, die Antwort nennt die echte Stelle. Sie lassen
  sich setzen und löschen, während das Programm läuft.
- **Anhalten** wirkt auch in `Delay`, `WaitKey` und `Flip`. **Beenden** räumt an der nächsten Marke
  auf wie `End`. Kommt das Programm an keiner vorbei (etwa in `Input`), endet es nach drei Sekunden.
- **Laufzeitfehler** halten erst an und beenden das Programm dann wie bisher.
- **Verbindung weg:** Das Programm läuft ohne Debugger weiter.
- **`Stop`** hält an, wenn ein Debugger verbunden ist. **`DebugLog`** geht dann an ihn, mit Datei und
  Zeile, sonst auf stderr. **`RuntimeStats`** meldet im Debug-Bau die Zahl der lebenden Type-Objekte.
- **Kosten:** „Schritt über“ setzt alle Marken scharf. Eine Funktion mit 20 Millionen
  Schleifendurchläufen dauert dabei 0,27 statt 0,03 s.
- **Firewall:** Das Programm lauscht nie. Windows hat für die Testprogramme keine Regel angelegt, bei
  eingeschalteter Nachfrage.
- **Im Stresstest gefunden und behoben:** „Beenden“ direkt nach „Anhalten“ konnte den Halt verpassen,
  das Programm endete dann erst nach drei Sekunden. Danach 400 von 400 Läufen gut.
- **Tests:** `tests/debug/run_dap_tests.js` (17 Fälle, eigener kleiner DAP-Client, braucht Node), aus
  `run_debug_tests.sh` und damit in der Suite. Windows und Linux 28/28 in `tests/debug/`.
  Volle Windows-Suite 545/545, dazu Netzwerk 40/40 und Plugins 72/72 im Debug-Bau.

## Stand DB1 (2026-12-06) — Marken, Rahmen, Tabellen

- **`blitzcc -d`** baut jetzt mit Marken und Rahmen und mit `-O1`. Ein Laufzeitfehler nennt den Ort,
  aus einer Funktion heraus auch die Aufrufliste:

  ```
  Runtime Error: Object does not exist (teile/tueren.bb, line 4)
    in Oeffne (teile/tueren.bb, line 4)
    in main program (include.bb, line 6)
  ```

  Namen von Includes stehen relativ zur Hauptdatei. Bei tiefer Rekursion kommen die innersten
  zwanzig Aufrufe und das Hauptprogramm. Das alte `-O0 -g` heißt **`-cppdebug`**.
- **IDE:** F5 mit Debug baut mit Marken, „Create Executable“ nie. Gilt für unsere IDE und die von
  Blitz3D, denn beide rufen `blitzcc` gleich auf.
- **`bb_debug.h`** (neu, nur im Debug-Programm): Marke `BB_ST`, Rahmen, Beschreibung der Werte aus
  dem C++-Typ, Tabellen, Fehlertext. `bb_debug.cpp` kommt mit DB2; bis dahin hält keine Marke an.
- **Abweichungen vom Entwurf unten:**
  - **`Case`:** Die Vergleiche merken sich nur den Ort. Gehalten wird am `Case`, der passt, und am
    `Default`. Sonst liefe ein Einzelschritt durch jeden `Case` eines langen `Select`.
  - **Schleifenkopf:** Nach `Wend` und `Next` gehört die Bedingung wieder zur Zeile von `While` oder
    `For` (`BB_AT`, ohne Halt). Das steht nur da, wo die Bedingung einen Fehler melden kann.
  - **Keine Marke** bekommen `Local x` und `Global x` ohne Wert, Labels, `Data` und `Const`.
- **Stapelüberlauf:** Unter Windows endete er stumm, samt der noch gepufferten Ausgabe. Jetzt bleibt
  Stapel für die Meldung übrig (`SetThreadStackGuarantee`), auch im Release-Bau.
- **Parser:** Jede Anweisung hat jetzt eine Spalte. Eine Fehlermeldung des Compilers nennt dadurch
  die richtige Spalte statt 1 (`neg_bug99_assign`).
- **Messung:** `speed_bench` 2.086 → 2.768 ms (+33 %), am stärksten `arrays` (401 → 915 ms). Bauzeit
  BLTZCRFT 9,0 → 9,7 s, EXE 5,2 → 5,8 MB (je ein Lauf).
- **Release-C++ unverändert:** 529 Programme (Tests, Beispiele, Samples) mit altem und neuem Compiler
  übersetzt, 389 erzeugte `.cpp` gleich, 140 von beiden abgelehnt.
- **Tests:** `tests/debug/` (11, läuft in der Suite mit; Windows und Linux). Mit
  `BLTZNXT_TEST_DEBUG=1` baut die ganze Suite mit `-d`. Volle Windows-Suite:
  Release 528/528, Debug-Bau 528/528.

## Stand DB0 (2026-12-06) — Feldgrenzen

- **`bb_array.h`** (neu, über `bb_api.h` ganz im Programm): `bb_at_` für `Dim`-Felder, `bb_vat_` für
  feste Felder `a[n]`. Beide prüfen immer und enden über `bb_RuntimeError` mit den Meldungen des
  Originals, `Array index out of bounds` und `Blitz array index out of bounds`. Der Emitter schreibt
  alle Feldzugriffe darüber (vorher `.at()` und ein ungeprüftes `[]`).
- **Kosten:** `Dim` unverändert (`arrays` 378 ms vorher und nachher). Bei festen Feldern verschwindet
  die Prüfung, wo g++ den Index kennt. Im ungünstigsten Fall, einer Schleife nur aus Zugriffen mit
  unbekanntem Index, 140 → 167 ms (lokal) und 126 → 185 ms (Type-Feld) für 256 Millionen Durchläufe.
- **Folge:** Ein altes Programm, das im Release-Original still über ein festes Feld hinausschrieb,
  endet jetzt mit einer Meldung. Steht in KNOWN_ISSUES.md.
- **Tests:** `test_bug243_*`, `test_bug244_*` (vier); volle Windows-Suite 517/517; Linux: 36 Tests mit
  Feldern, 35 bestanden, `test_3d_klang` ist dort eine bekannte Auslassung.

## Ziel

F5 startet das Programm wie bisher. Es lässt sich an jeder Stelle anhalten, Zeile für Zeile
weiterführen und ansehen: wo es steht, wer es aufgerufen hat, was in den Variablen steht. Ein
Laufzeitfehler hält an der Stelle an, an der er passiert, und nennt Datei und Zeile.

Maßstab ist, was der Blitz3D-Debugger **leistet**, nicht wie er aussieht (Nutzer 2026-10-29). Er
läuft unter Windows und Linux gleich.

**Nicht Ziel:** Code im laufenden Programm ändern, rückwärts laufen, in Plugins oder eingebaute
Befehle hineinsteigen, Debuggen auf einem anderen Rechner.

## Was das Original kann

Gelesen im offiziellen Repository (`debugger/`, `gxruntime/gxruntime.cpp`, `compiler/stmtnode.cpp`,
`varnode.cpp`, `bbruntime/`).

| | Blitz3D | BLTZNXT, Ziel |
|---|---|---|
| Anhalten, Weiter, Beenden | ja | ja |
| Einzelschritt: über, hinein, hinaus | ja, je Anweisung | ja |
| `Stop` im Quelltext | ja | ja |
| Haltepunkte im Editor | **nein**, nur `Stop` | ja |
| Aufrufliste mit lokalen Variablen | ja | ja |
| Globale Variablen, Konstanten | ja | ja |
| Felder von Type-Objekten | ja, höchstens drei Ebenen tief | ja, beliebig tief auf Klick |
| `Dim`-Felder | **nein** | ja |
| Feste Felder `a[3]` | nur die Größe | ja, mit Inhalt |
| Alle Objekte eines Type | **nein** | ja |
| Werte ändern | **nein** | ja (Frage 7) |
| `DebugLog` | ja | ja |
| Laufzeitfehler | Meldung, steht auf der Anweisung | ebenso, Variablen bleiben ansehbar |

So arbeitet es: Im Debug-Bau ruft jede Anweisung `_bbDebugStmt(pos, datei)` auf, jede Funktion
`_bbDebugEnter`/`_bbDebugLeave`. Beim Anhalten pausiert die Laufzeit den Ton, setzt Tasten und Maus
zurück und bearbeitet weiter Fensternachrichten. Schleifen haben eine eigene Marke an `Wend`,
`Next` und `Until`. Feld- und Objektzugriffe werden nur im Debug-Bau geprüft.

## Was bei uns da ist

- **Günstig:** Der Emitter legt alle lokalen Variablen an den Anfang der C++-Funktion, jede mit
  festem Typ. Jede Blitz-Anweisung läuft durch `emitStmt`. `SourceMap` führt jede Zeile auf Datei
  und Zeile zurück, auch hinter `Include`.
- **Anhalten gibt es schon:** `bb_suspend_` (Fokusverlust im Vollbild) pausiert den Ton und setzt
  die Eingaben zurück. Alle Wartebefehle und `Flip` laufen durch `bb_PollEvents` oder
  `bb_plugin_tick_`.
- **Debug-Schalter:** Die IDE gibt `-d` schon mit (Vorgabe an). Er bewirkt dort heute nur, dass
  Grafikmodus 0 ein Fenster öffnet; der Bau bleibt `-O2`. Auf der Kommandozeile baut `-d` dagegen
  `-O0 -g` für die Fehlersuche im erzeugten C++.
- **Leer:** `Stop` und `RuntimeStats` tun nichts, `DebugLog` schreibt auf stderr.
- **Fehler ohne Ort:** `bb_RuntimeError` meldet den Text ohne Datei und Zeile und endet.

Zwei Fehler, die dabei auffielen (gemessen 2026-12-06, behoben in DB0):

1. **`Dim`-Feld über die Grenze** (`Dim a(3)`, `a(9)=1`): Das Programm endet mit
   `terminate called after throwing an instance of 'std::out_of_range'` statt mit
   `Array index out of bounds` (BUG-243).
2. **Festes Feld über die Grenze** (`Local a[3]`, `a[9]=1`): Das Programm schreibt still in fremden
   Speicher und läuft weiter. Das Original meldet im Debug-Bau `Blitz array index out of bounds`
   (BUG-244).

## Messung: was kostet ein Debug-Bau?

Prototyp im Scratchpad: erzeugtes C++ per Skript mit einer Marke je Anweisung und einem
Aufrufrahmen je Funktion versehen, der auf alle lokalen Variablen zeigt. `speed_bench`, Windows,
g++ 14.2, Median aus 3:

| Bau | strings | math | types | banks | arrays | gesamt |
|---|---|---|---|---|---|---|
| Release `-O2` | 390 | 558 | 305 | 328 | 377 | **1.958 ms** |
| nur Zeile merken, `-O2` | 385 | 562 | 309 | 322 | 401 | 1.982 ms |
| Marken + Rahmen, `-O2` | 377 | 558 | 319 | 399 | 823 | **2.480 ms** |
| Marken + Rahmen, `-O1` | 397 | 597 | 320 | 466 | 749 | **2.526 ms** |
| heutiges `-d` (`-O0 -g`) | 1.078 | 822 | 1.028 | 9.345 | 12.164 | 24.442 ms |

Bauzeit BLTZCRFT (4.676 Marken, 235 Funktionen, je ein Lauf): Release 7,8 s, mit Marken `-O2`
13,7 s, mit Marken `-O1` **8,9 s**. Die EXE wächst um rund 0,4 MB.

Gegenprobe: An jeder Marke eines kleinen `-O2`-Programms Ganzzahl, Kommazahl und Zeichenkette über
die Rahmen gelesen, alle Werte stimmten; ein von außen geänderter Wert wirkte sofort auf die
laufende Schleife.

**Folgerung:** Der Debug-Bau bleibt optimiert (`-O1`). Er kostet in der Messung knapp 30 % statt
den Faktor 12; am stärksten trifft es enge Schleifen über Felder. Nicht gemessen: Bildraten echter
Spiele und Linux.

## Entwurf

### Überblick

```
 IDE (Renderer)          IDE (Main-Prozess)            Programm (Debug-Bau)
 Haltepunkte, Werte  <-> Dienst "debug"           <->  bb_debug.cpp
 aktuelle Zeile          lauscht auf 127.0.0.1,        verbindet sich, wenn
                         DAP-Client                    BLTZNXT_DEBUG gesetzt ist
```

### Weg: eigene Marken statt gdb

Verworfen ist gdb mit Zeilenangaben im erzeugten C++ (`#line`). Es müsste mitgeliefert oder unter
Linux installiert werden, zeigte C++-Typen statt Blitz-Werten, bräuchte einen unoptimierten Bau
(Faktor 12) und wüsste nichts von Ton, Fenster und Eingaben. Eigene Marken sind der Weg des
Originals, verhalten sich auf beiden Systemen gleich und kosten wenig.

### Compiler

Nur im Debug-Bau, das C++ eines Release-Baus bleibt Byte für Byte wie heute:

- **Marke je Anweisung:** `BB_ST(n)` merkt die Nummer im Rahmen und prüft **ein** Byte
  `bb_dbg_bp_[n]`. Ein Haltepunkt setzt sein Byte. Anhalten und Einzelschritt setzen alle; was
  davon wirklich hält, entscheidet die Laufzeit. Im Normalfall kostet eine Marke so einen
  Speicherzugriff und einen Vergleich.
- **Wo Marken stehen:** vor jeder Anweisung, an `Wend`, `Next`, `Until`/`Forever`, an jeder
  `ElseIf`-Bedingung und jedem `Case`. `A : B : C` sind drei Marken auf einer Zeile.
- **Rahmen je Funktion** (und einer für das Hauptprogramm): Funktionsnummer, aktuelle Marke, Zeiger
  auf Parameter und lokale Variablen, Zeiger auf den Aufrufer. Ein Objekt auf dem Stapel, das sich
  selbst an- und abmeldet.
- **Tabellen:** Marken (Datei, Zeile, Spalte), Funktionen, Variablen mit Namen wie im Quelltext,
  Types mit Feldern, Konstanten. Die Form eines Werts (Zahl, Text, Objekt, Feld von …) liefert ein
  Template aus dem C++-Typ; der Emitter muss nur Namen kennen.
- **Offen im Parser:** Nicht jede Anweisung trägt eine Spalte. Ohne Spalte wird die ganze Zeile
  hervorgehoben; DB1 trägt die fehlenden nach.

### Laufzeit

- **Eigene Quelle `bb_debug.cpp`** als drittes Mitglied von `libbltzrt.a`. Nur ein Debug-Bau
  spricht sie an, also landet sie auch nur dort in der EXE. Eine zweite Laufzeit-Bibliothek
  (in SPEED.md offengelassen) ist nicht nötig.
- **Wer arbeitet:** Das Hauptprogramm hält an einer Marke an und tut dort nichts, außer das Fenster
  lebendig zu halten. Ein eigener Thread bedient die Verbindung und liest die Werte, solange das
  Programm steht. So lässt sich auch nach einem Stapelüberlauf noch nachsehen.
- **Anhalten** wirkt an der nächsten Marke und, über `bb_PollEvents` und `bb_plugin_tick_`, auch
  während `WaitKey`, `Delay` oder `Flip`. Ausnahme: `Input$` in der Konsole wartet auf die
  Eingabezeile, dort greift Anhalten erst danach.
- **Während des Halts:** Ton aus, Tasten und Maus zurückgesetzt (wie `bb_suspend_`), ein
  versteckter Mauszeiger wird sichtbar, das Fenster bleibt verschiebbar und zeigt das letzte Bild.
  Ein Mehrspieler-Programm ist für die anderen so lange eingefroren und fliegt irgendwann heraus.
- **Schritte** wie im Original über die Aufruftiefe. Ein Haltepunkt in einer übersprungenen
  Funktion hält trotzdem. `Gosub` hat keinen eigenen Rahmen.
- **Laufzeitfehler:** `bb_RuntimeError`, Plugin-Fehler, Division durch 0 und Zugriffsfehler melden
  erst an den Debugger und warten; danach endet das Programm. Ohne Debugger nennt die Meldung im
  Debug-Bau Datei und Zeile: `Runtime Error: Object does not exist (gegner.bb, line 42)`. Das
  kommt auch Nutzern der Blitz3D-IDE zugute.
- **`DebugLog`** geht an den Debugger, sonst wie heute auf stderr. **`Stop`** hält an, ohne
  Debugger läuft das Programm weiter (Entscheidung 2026-10-04). **`RuntimeStats`** schreibt wie im
  Original die Zahl lebender Objekte ins Debug-Log.

### Verbindung

- Die **IDE lauscht** auf `127.0.0.1`, freier Port, und setzt `BLTZNXT_DEBUG=<port>:<token>` für
  das Programm. Das **Programm verbindet sich** und weist sich mit dem Token aus. Es öffnet also
  nie selbst einen Port; eine Firewall-Frage kommt nicht (geprüft in DB2).
- Ohne die Variable verbindet sich ein Debug-Bau mit nichts. Andere Adressen als der eigene Rechner
  sind nicht einstellbar. Das Programm löscht die Variable nach dem Lesen, damit ein mit `ExecFile`
  gestartetes Programm sie nicht erbt.
- Bricht die Verbindung ab (IDE geschlossen), läuft das Programm ohne Debugger weiter.
- NETWORKING.md verspricht eine vollständige Liste aller Verbindungen und bekommt diese dazu.

### Sprache der Verbindung: Debug Adapter Protocol

DAP ist das offene Protokoll, das VS Code und andere Editoren sprechen. Die Laufzeit beantwortet
eine feste Auswahl direkt: `initialize`, `setBreakpoints`, `configurationDone`, `threads`,
`stackTrace`, `scopes`, `variables`, `setVariable`, `evaluate`, `continue`, `next`, `stepIn`,
`stepOut`, `pause`, `disconnect`, `terminate`; Ereignisse `initialized`, `stopped`, `continued`,
`output`, `terminated`.

- **Dafür:** Bedeutung und Ablauf sind fertig beschrieben. Der Wunsch nach einer dokumentierten
  Schnittstelle zwischen Laufzeit und IDE (Nutzer 2026-10-29) ist damit erfüllt, und andere
  Editoren bekämen später mit einer kleinen Erweiterung denselben Debugger.
- **Preis:** JSON in der Laufzeit. Ein kleiner Leser steckt schon im glTF-Lader (`bb_Json_`), ein
  Schreiber fehlt.
- Texte gehen als UTF-8 hinaus (Blitz-Zeichenketten sind Windows-1252), Pfade ebenso.

### Werte

- **Bereiche:** Lokal je Aufruf, Global, Konstanten, dazu **Types**: je Type die Zahl lebender
  Objekte, aufklappbar in Listenreihenfolge.
- **Geladen wird auf Klick**, große Felder in Blöcken zu 100. Ein `Dim welt(255,255)` kostet
  nichts, solange es niemand aufklappt; im Kreis verweisende Objekte sind kein Problem.
- **Schreibweise wie im Quelltext:** `held.Gegner`, `x# = 2.5`, `name$ = "Bob"`, `ziel.Gegner = Null`.
- **Ausdrücke** (Überwachen, Mauszeiger über einer Variable): Namen, `\feld`, `feld(i,j)`, `a[i]`.
  Keine Funktionsaufrufe, denn ein Blick auf einen Wert darf das Programm nicht verändern.
- Später denkbar: Entity-Handles auflösen („Mesh, Position 1/2/3“).

### IDE

Eine Erweiterung `debugger` auf den vorhandenen Erweiterungspunkten, im Main-Prozess ein Dienst
`debug` (lauschen, DAP-Client). Der Kern bleibt unberührt.

- **Haltepunkte:** Klick an den Rand neben der Zeilennummer oder F9. Sie wandern beim Bearbeiten
  mit, werden je Datei gemerkt und nie in die `.bb` geschrieben. Steht auf der Zeile keine
  Anweisung, rückt der Haltepunkt beim Start auf die nächste.
- **Beim Halt:** Datei öffnen, aktuelle Anweisung hervorheben, IDE nach vorn. Beim Weiterlaufen
  kommt das Spielfenster nach vorn.
- **Ansichten:** rechts Variablen, Überwachen und Aufrufliste, unten ein Reiter „Debug-Log“ neben
  „Output“. Sie erscheinen mit der Debug-Sitzung und verschwinden danach.
- **Fehler:** Meldung über der Zeile im Editor statt eines Dialogs, Variablen bleiben ansehbar,
  dann „Beenden“.
- **Tasten** (Original: keine Tastenkürzel in der Ressource `debugger.rc` gefunden): F5 im Halt =
  Weiter, F9 Haltepunkt, F10 Schritt über, F11 hinein, Umschalt+F11 hinaus, Umschalt+F5 Beenden.
  Keins davon ist in der IDE anders belegt; F5 bekommt nur im Halt die zweite Bedeutung.
- **Quelltext inzwischen geändert:** Die IDE sagt, dass das laufende Programm älter ist.
- **Gehe zur Definition** (F12, Strg+Klick) für Funktionen, Types, Konstanten, Globale und Labels,
  auch über `Include`. Es braucht den Debugger nicht, steht aber in der Roadmap für dieses Update.

### Was ein Debug-Bau ist

| Aufruf | Ergebnis |
|---|---|
| IDE, F5, „Debug-Modus?“ an (Vorgabe) | Marken, `-O1`, Debugger |
| IDE, F5, Debug aus | Release, wie heute |
| IDE, „Create Executable“ | **immer ohne Marken**, auch mit Debug an |
| Blitz3D-IDE, F5 mit Debug | Marken, kein Debugger, Fehler mit Datei und Zeile |
| `blitzcc -d x.bb` | Marken, `-O1` (bis DB1 `-O0 -g`, jetzt `-cppdebug`) |

## Arbeitspakete

| Paket | Inhalt | fertig, wenn |
|---|---|---|
| **DB0** | Feldgrenzen melden (BUG-243, BUG-244), auch ohne Debug | Meldungen wie im Original, Suite grün |
| **DB1** | Compiler: Marken, Rahmen, Tabellen; Fehler mit Datei, Zeile und Aufrufliste auf stderr | Release-C++ aller Tests unverändert, Suite auch mit `-d` grün |
| **DB2** | `bb_debug.cpp`: Verbindung, DAP, Haltepunkte, Schritte, Anhalten; Prüf-Client in `tests/debug/` | Prüf-Client steuert Programme unter Windows und Linux |
| **DB3** | Werte: Variablen, Types, Felder, Listen, Ausdrücke, Ändern | Prüf-Client liest und setzt jede Art von Wert |
| **DB4** | Halten im echten Programm: Fenster, Ton, Uhr, Maus, Vollbild, Fehler, Stapelüberlauf | BLTZCRFT und Blox'n'Balls halten an und laufen sauber weiter (Fenstertests nach OK des Nutzers) |
| **DB5** | IDE: Dienst, Befehle, Haltepunkte, aktuelle Zeile, Aufrufliste, Variablen, Debug-Log | UI-Szenario mit echtem Programm grün, Windows und Linux |
| **DB6** | IDE: Überwachen, Werte unter dem Mauszeiger, Gehe zur Definition | UI-Szenarien grün |
| **DB7** | Anleitung `DEBUGGING.md` (englisch), README, KNOWN_ISSUES, NETWORKING, Pakete, Release 0.10.0 | veröffentlicht |

DB0 und DB1 bringen schon allein etwas: Fehler mit Datei und Zeile. Nach DB5 ist der Debugger in
der IDE benutzbar und ein guter Zeitpunkt für das nächste Testpaket.

## Risiken

- **Marken und `Goto`:** Im C++ darf ein Sprung keine Initialisierung überspringen. Der Rahmen
  steht deshalb ganz oben in der Funktion, Marken sind reine Anweisungen. DB1 prüft das mit allen
  `Goto`/`Gosub`-Tests im Debug-Bau.
- **Zeitverhalten:** Enge Schleifen laufen im Debug-Bau bis zu doppelt so lange (Messung `arrays`).
  Ein Spiel, das ohnehin knapp läuft, ruckelt dann. Abhilfe ist wie in Blitz3D: Debug ausschalten.
- **Endlose Rekursion:** `-O2` machte im Test aus einer solchen Funktion eine Endlosschleife ohne
  Fehlermeldung. Mit Rahmen sollte sie als Stapelüberlauf enden; DB4 prüft es.
- **Suite:** Ein zweiter Lauf mit `-d` verdoppelt die Zeit. Er ist für DB1 nötig, danach reicht
  eine Auswahl.

## Fragenkatalog

**Alle Empfehlungen vom Nutzer übernommen (2026-12-06).**

1. **Weg:** eigene Marken im Debug-Bau statt gdb? *Empfehlung: ja.*
2. **Protokoll:** Laufzeit spricht direkt DAP, die IDE lauscht auf `127.0.0.1`, das Programm
   verbindet sich mit Token? *Empfehlung: ja.* Alternative wäre ein eigenes, kleineres Protokoll;
   dann müssten wir es selbst beschreiben, und andere Editoren blieben außen vor.
3. **`blitzcc -d`** bekommt die neue Bedeutung (Marken, `-O1`); das alte `-O0 -g` zieht auf einen
   Schalter `-cppdebug` um? *Empfehlung: ja.* `-d` heißt dann in IDE und Konsole dasselbe. Das alte
   Verhalten braucht nur, wer BLTZNXT selbst entwickelt.
4. **Feldgrenzen immer prüfen**, auch im Release? Das Original prüft nur im Debug-Bau. *Empfehlung:
   ja*, nach der Linie vom 2026-09-23 (Handles immer prüfen). `Dim` wird heute schon geprüft, nur
   die Meldung ist falsch; bei `a[i]` kommt ein Vergleich dazu, DB0 misst die Kosten.
5. **Datei und Zeile auch im Release-Bau?** Kostet im Benchmark gut 1 % (Felder rund 6 %) und
   schreibt Dateinamen in die EXE. *Empfehlung: nein*, wie in Blitz3D. F5 läuft ab Werk mit Debug,
   beim Entwickeln ist der Ort also immer da.
6. **Uhr beim Halt:** `MilliSecs` und Timer stehen still, solange das Programm angehalten ist? Im
   Original laufen sie weiter, und Spiele mit Zeitdifferenz machen danach einen Satz. *Empfehlung:
   anhalten.* Ohne Debugger ändert sich nichts.
7. **Werte ändern** (Zahlen und Texte, Objekte nur auf `Null`) schon im ersten Release? Das Original
   konnte es nicht. *Empfehlung: ja*, der Prototyp zeigt, dass es einfach ist.
8. **Vollbild:** Eine Debug-Sitzung läuft immer im Fenster, auch bei `Graphics 800,600,32,1`?
   *Empfehlung: ja*, mit einer Einstellung zum Abschalten. Sonst verdeckt das angehaltene Spiel
   die IDE.
9. **Haltepunkte mit Bedingung** (`leben < 1`) und Zählern: jetzt oder später? *Empfehlung:
   später.* `If leben < 1 Then Stop` leistet dasselbe und geht ab DB2.
10. **Tasten** F9, F10, F11, Umschalt+F11 und F12 wie in Visual Studio? *Empfehlung: ja.*
