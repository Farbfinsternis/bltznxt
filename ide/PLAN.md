# Plan: BLTZNXT IDE

Stand 2026-09-29. Ziel der ersten Ausbaustufe: **kann, was die Original-IDE von Blitz3D kann** —
so wie beim Compiler zuerst Kompatibilität, dann mehr. Und: **nichts ist in Stein gemeißelt.**
Alles Folgende ist ein Arbeitsplan, kein Vertrag; wo ein Punkt sich als falsch erweist, wird er
geändert und hier nachgezogen.

Nachgeführt 2026-11-28: Wünsche für das **IDE-Update** (Themes, Projekte, Steam) in Abschnitt 3
(P8–P10) und Abschnitt 4 (Fragen 6–10). Gearbeitet wird daran auf dem Zweig `ide-update`.

Quelle der Bestandsaufnahme: `blitzide/` und `debugger/` im offiziellen Repo
(github.com/blitz-research/blitz3d, gelesen 2026-09-29: `mainframe.cpp`, `editor.cpp`, `libs.cpp`,
`prefs.cpp`, `funclist.cpp`, `blitzide.rc`, `debugger/*`), dazu die Installation unter `F:\dev\Blitz3D`.

---

## 1. Was die Original-IDE kann

Die Original-IDE ist klein (rund 3000 Zeilen MFC). Ein Fenster mit Tabs; ein Tab ist ein Editor
oder die Hilfe. Ein Projekt gibt es nicht: die IDE kennt nur Dateien, und die Umgebung eines
Programms ist der Ordner seiner Quelldatei.

### Datei
| Funktion | Verhalten im Original |
|---|---|
| Neu (Strg+N) | Tab „`<untitled>`“, beliebig viele |
| Öffnen (Strg+O) | Dialog, Filter `.bb`, Bilder, Klänge, 3D-Modelle, alle Dateien. **Medien werden nicht geöffnet**, sondern an `mediaview.exe` übergeben |
| Schließen / Alle schließen | Strg+F4; bei Änderungen Ja/Nein/Abbrechen |
| Speichern / Speichern unter / Alle speichern | Strg+S; **Sicherungskopien** `datei.bb_bak1`, `_bak2` (Einstellung `edit_backup`, Standard 2) |
| Nächster / vorheriger Tab | Strg+Tab, Strg+Umschalt+Tab |
| Drucken | Strg+P |
| Zuletzt geöffnet | 10 Einträge, zuletzt benutzte oben |
| Start mit Dateiname | `blitzide datei.bb` öffnet sie |
| Datei schon offen | wechselt zum vorhandenen Tab (Pfadvergleich ohne Groß-/Kleinschreibung) |
| Beenden | fragt bei jedem geänderten Tab nach |

### Bearbeiten
Ausschneiden, Kopieren, Einfügen, Alles auswählen, Suchen (Strg+F), Weitersuchen (F3), Ersetzen
(Strg+R); Rechtsklick zeigt das Bearbeiten-Menü; **Tab / Umschalt+Tab** rücken markierte Zeilen
ein und aus; **Enter übernimmt die Einrückung** der Zeile; „Symbolleiste anzeigen“ (Umschalt+Esc)
blendet Symbol- und Statusleiste zusammen aus. Statuszeile: `Row:12 Col:4 *` (Stern = geändert).

### Editor
- Färbung in **sieben** Farben: Hintergrund, Zeichenkette, Bezeichner, Schlüsselwort,
  Kommentar, Zahl (auch `$FF`), Standard.
- **Schlüsselwörter werden zur Schreibweise der Befehlsliste korrigiert** (`graphics` → `Graphics`),
  sobald der Cursor das Wort verlässt. Die Liste kommt bei jedem Start von `blitzcc +k`.
- **Drei Listen unter dem Editor**: `funcs`, `types`, `labels` — Klick springt zur Zeile. Sie
  werden zeilenweise nachgeführt, nicht durch einen Parser der ganzen Datei.
- Schnellhilfe (F1): zeigt die Signatur des Wortes unter dem Cursor in der Statuszeile; **zweites
  F1 auf demselben Wort** öffnet die Hilfeseite des Befehls.

### Programm
| Funktion | Verhalten |
|---|---|
| Programm starten (F5) | speichert alle geänderten **benannten** Dateien, ruft `blitzcc -q [-d] "datei.bb" [Kommandozeile]` |
| Nochmal starten (F6) | öffnet die zuletzt gebaute Datei und startet sie |
| Fehler suchen (F7) | `-c`: nur übersetzen |
| Programm erstellen… | `-o "x.exe"`; warnt, wenn Debug an ist |
| Kommandozeile… | Text, der an das Programm geht (`cmd_line`) |
| Debug an/aus | `-d`; Standard **an** |
| **Namenloser Tab** | Text wird nach `<Blitz>\tmp\tmp.bb` geschrieben, gebaut, der Tab bleibt namenlos. So läuft „schnell etwas ausprobieren“ ohne Speichern. |

Bau-Ablauf (`compile()`): Umgebungsvariable `blitzide=1`, stdout+stderr in **einer** Leitung
gelesen. Zeilen, die auf `...` enden, sind Fortschritt (Balken im Dialog „Compiling“). Beginnt
eine Zeile mit `"`, ist es ein Fehler `"datei":z:s:z:s:Meldung`: die IDE öffnet die Datei, setzt den
Cursor und zeigt die Meldung in einem Dialog. `Executing…` beendet den Dialog; das Programm läuft
als eigener Prozess.

### Hilfe
Ein **HTML-Tab** mit `help\index.html`: Start (Strg+H), Zurück, Vor. Ein Link auf eine `.bb`-Datei
(Beispiele) öffnet sie im Editor. Die Befehlsseiten liegen unter `help\commands\2d_commands\` und
`3d_commands\`. „Über“-Dialog.

### Einstellungen (`cfg\blitzide.prefs`)
Textdatei, Schlüssel und Wert: `prg_debug`, `prg_lastbuild`, `win_rect`, `win_maximized`,
`win_notoolbar`, `font_editor/tabs/debug`, sieben `rgb_*`, `edit_tabs` (Tabbreite, 4),
`edit_blkcursor`, `edit_backup`, `img_toolbar`, `cmd_line`, `file_recent` (bis 10). Es gibt
**keinen Einstellungsdialog**; man bearbeitet die Datei. Ein unbekannter Schlüssel setzt alles auf
die Vorgabe zurück.

### Start
`blitzcc -q` (jede Ausgabe = „Compiler environment error“), `blitzcc -v` (Versionen), `blitzcc +k`
(Befehle). Arbeitsverzeichnis ist zunächst `<Blitz>\samples`.

### Debugger (eigenes Fenster, vom Laufzeitsystem gestartet)
Schnittstelle `Debugger` in `debugger.h`: `debugRun`, `debugStop`, `debugStmt(pos,file)`,
`debugEnter(frame,env,func)`, `debugLeave`, `debugLog`, `debugMsg(msg,serious)`, `debugSys`.
Bedienung: **Run, Stop, Step over, Step into, Step out, End**. Anzeige: Quelltext mit aktueller
Anweisung, Aufrufliste, Variablenbaum (global, lokal, Objekte/Typen), Debug-Log
(`DebugLog`-Ausgaben), Laufzeitfehler als Meldung. Das gibt es bei uns **heute nicht**
(KNOWN_ISSUES: „Debug switch is ignored“) und braucht Arbeit im Compiler — eigene Phase.

### Bewusst nicht Teil der Parität
Funktionsumfang der Editions „Blitz2D/Plus“ (`#ifdef PLUS`), Toolbar-Bitmaps als Format,
Windows-RichEdit-Eigenheiten (Textlimit), der Hilfe-Inhalt selbst (gehört zum Blitz3D-Paket).

---

## 2. Architektur: klein im Kern, alles andere Erweiterung

Leitsatz: **Der Kern kennt keine Funktion der IDE.** Datei-Tabs, Bauen, Hilfe, Gliederung,
Einstellungen, Debugger sind alle *eingebaute Erweiterungen*, die genau dieselbe Schnittstelle
benutzen wie eine spätere fremde. Was eine eingebaute Erweiterung nicht darf, darf der Kern
nicht heimlich anbieten — dann fehlt dem Kern ein Erweiterungspunkt, und den bauen wir.

```
ide/
  electron-main.js          Prozess-Start, Fenster; sonst nichts
  electron/                 MAIN-Prozess: alles, was das Betriebssystem berührt
    services/               fs, toolchain (blitzcc), process, settings-store, dialogs …
    bridge.js               EIN generischer Kanal; Dienste melden sich an
  src/                      RENDERER
    core/                   Kern (framework-frei, in Node testbar)
      commands.js           Befehlsregister
      contributions.js      Erweiterungspunkte
      services.js           Dienste nach Namen
      events.js             Ereignisse
      settings.js           Einstellungen (geschichtet, versioniert)
      documents.js          Dokumentmodell
      extensions.js         Laden / Aktivieren
    shell/                  Fenster: Menüleiste, Symbolleiste, Tabs, Panels, Statuszeile
    extensions/             eingebaut (später: auch aus einem Benutzerordner)
      files/  editor/  language-blitz/  build-run/  outline/
      help/   settings/  recent/        debugger/
    platform/               Brücke zum Backend (heute schon da)
```

### Erweiterungspunkte (Contribution Points)
Eine Erweiterung ist `{ id, version, activate(ctx), contributes }` und darf beitragen:

- **Befehle** (`id`, Titel, Handler, `enabledWhen`) — Menüs, Tastenkürzel, Symbolleiste,
  Kontextmenü und später eine Befehlspalette verweisen **nur auf Befehls-IDs**. Genau wie die
  `ID_*` des Originals, nur offen.
- **Menüs / Symbolleistenknöpfe / Kontextmenüs / Tastenkürzel** — deklarativ, als Daten. Ein
  Kürzel umlegen heißt Daten ändern, nicht Code.
- **Ansichten** (Tab-Inhalt, Seitenleiste, unteres Panel): Editor, Hilfe, Gliederung, Ausgabe,
  Debugger. Eine Ansicht ist eine Funktion `mount(element, ctx)`; kein Kern-Wissen darüber.
- **Statuszeilen-Einträge** (Cursorposition, Compiler-Version, Debug-Schalter …).
- **Einstellungen** mit Schema (Typ, Vorgabe, Beschreibung) — der Einstellungsdialog wird aus den
  Schemata der Erweiterungen erzeugt.
- **Sprachdienste** (Färbung, Hover, Vervollständigung, Symbole, Diagnosen) — dünne Schicht über
  Monaco, damit auch Monaco austauschbar bleibt.
- **Toolchain-Adapter** (siehe unten).
- **Dokumenttypen**: `bb` öffnet einen Editor, `png`/`wav`/`x` einen Medienbetrachter (oder wie im
  Original ein externes Programm).

### Dienste und Ereignisse
Erweiterungen holen sich Dienste per Namen (`ctx.services.get('documents')`), nicht per Import
einer Nachbarn-Datei. Ereignisse (`document:saved`, `build:started`, `build:finished`,
`settings:changed` …) entkoppeln die Erweiterungen voneinander. Damit kann jede Erweiterung
entfernt, ersetzt oder ergänzt werden, ohne dass eine andere bricht.

### Trennung Renderer / Main
Der Renderer kennt nur `platform/` (heute schon so). Die Brücke bekommt **einen** generischen
Kanal `invoke(dienst, methode, args)` mit Anmeldung im Main-Prozess statt einer festen Liste von
IPC-Kanälen. Ein neuer Dienst braucht dann keine Änderung an `preload.js`. Ein späterer Wechsel
auf Tauri ersetzt den Transport, nicht die IDE.

### Werkzeugkette: die IDE kennt nur die Kommandozeile
Bleibt so wie heute: kein Include, kein Linken, kein Wissen aus `src/compiler/`. Neu ist die
Form: ein **Toolchain-Adapter** übersetzt zwischen IDE und Compiler. Der Standardadapter spricht
das Protokoll der Original-IDE (`blitzide=1`, `-q`, `-c`, `-o`, `+k`, Fehlerzeile
`"datei":z:s:z:s:msg`) — dann läuft die IDE gegen **jeden** blitzcc, auch den Originalen. Ein
zweiter Adapter kann später reichere Ausgaben nutzen (strukturierte Fehler, Warnungen, Debug),
sobald der Compiler sie anbietet; die IDE fragt Fähigkeiten ab, statt eine Version anzunehmen.

### „Kein Projekt“ ist eine Eigenschaft, keine Einschränkung
- **Arbeitsordner = Ordner der aktiven Quelldatei.** Dort läuft das Programm (das tut
  `blitzcc` schon), dort werden `Include`-Pfade und Medien relativ aufgelöst. Es gibt keine
  Projektdatei.
- **Namenlose Dokumente** (`scratch`) sind vollwertige Dokumente mit einem Ordner in
  `%TEMP%\bltznxt-ide\`; jeder Tab bekommt seine Datei (Original: eine gemeinsame `tmp.bb`,
  dadurch keine zwei namenlosen Programme gleichzeitig baubar). Aufräumen beim Beenden und beim
  nächsten Start. Speichern verschiebt sie an den gewählten Ort.
- Später, **optional**: eine Ordnerübersicht ab dem Arbeitsordner und ein `.bltznxt`-Ordner für
  Einstellungen pro Ordner (Kommandozeile, Debug). Das ist eine Erweiterung; ohne sie
  funktioniert alles wie im Original.
- **Projekte kommen dazu, ersetzen aber nichts** (entschieden 2026-11-28, P9): Standard bleibt
  „einfach loslegen“. Wer will, legt über *Datei › Neues Projekt* ein echtes Projekt mit einer
  `.bltzprj`-Datei an; nur dort gibt es eigenes Icon, Versionsangaben und Steam. Ohne Projekt
  verhält sich die IDE wie oben beschrieben.

### Einstellungen und Zustand
- **Einstellungen** (JSON, geschichtet: Vorgabe → Benutzer → optional Ordner). Unbekannte
  Schlüssel bleiben erhalten und lösen nichts aus (Original: Totalverlust). Schema-Version im
  Dokument, Migrationen als Funktionen.
- **Zustand** (zuletzt geöffnete Dateien, Fensterposition, letzter Build) getrennt von
  Einstellungen: der Benutzer bearbeitet das eine, die IDE schreibt das andere.
- **Import von `blitzide.prefs`** (Farben, Schrift, Tabbreite, Sicherungen, Kommandozeile,
  zuletzt geöffnet) beim ersten Start, wenn die Original-IDE gefunden wird.
- Farben und Schrift sind **Themes** (Daten), das „Blitz3D-Klassik“-Theme ist die
  Original-Vorgabe (`#225588` mit den sieben Farben von oben).

### Was wir bewusst nicht festlegen
- **Kein UI-Framework** im Kern. Der Kern ist reines JavaScript ohne DOM; die Shell ist dünn
  und ersetzbar. Ob später Lit, Preact oder nichts, entscheidet sich an der Shell, nicht am Kern.
- **Monaco** ist heute der Editor, aber nur hinter der Sprachdienst-/Editor-Schicht
  (`extensions/editor`). Andere Editoren (CodeMirror) blieben möglich.
- **Erweiterungen von außen** (aus einem Benutzerordner) erst nach der Parität. Die
  Manifest-Form soll dann schon stimmen; die Schnittstelle ist bis dahin als *experimentell*
  markiert und darf sich ändern.
- **Sprache der Oberfläche**: Texte kommen aus einer Tabelle (`t('file.save')`), nicht aus dem
  Code — Englisch und Deutsch sind später Daten.

---

## 3. Phasen

Jede Phase endet mit etwas, das sich **ausprobieren und testen** lässt. Reine Kern-Module werden
mit `node --test` geprüft (kein Electron nötig); die Oberfläche mit dem Smoke-Test
(`ide/test/smoke.js`), der dafür erweitert wird.

### P0 — Fundament ✓ (2026-09-29)
- Kern: Befehle, Erweiterungspunkte, Dienste, Ereignisse, Kontextschlüssel mit `when`-Ausdrücken,
  Tastenkürzel, Einstellungen, Dokumentmodell, Menümodell, Erweiterungs-Host — `ide/src/core/`.
- Shell: Menüleiste, Symbolleiste, Tab-Leiste, Ansichten, unteres Panel, Statuszeile, Dialoge —
  `ide/src/shell/`, aus Beiträgen gefüllt; ein Menü ohne Einträge bleibt unsichtbar.
- Einheitliche Brücke `invoke(dienst, methode, ...)`; `backend.js` ist der Dienst `toolchain`
  geworden, dazu der Dienst `store` (Einstellungsdatei).
- Eingebaute Erweiterungen: `workbench` (Menügerüst, „Show Toolbars“, About), `toolchain`,
  `language-blitz`, `editor`.
- Smoke-Test repariert (BUG-121) und auf reines Node umgestellt.
- **Geprüft durch:** `npm test` (Kern und Zusammenbau, 42), `npm run test:smoke` (Compiler-
  Anbindung), `npm run test:ui` (echte Oberfläche in Electron). Das Kriterium — ein Menüpunkt
  aus einer Erweiterung erscheint und löst seinen Befehl aus — steht in beiden Ebenen.

**Beim Bauen entschieden** (nicht im ursprünglichen Plan):
- `contributes` einer Erweiterung darf eine Funktion `contributes(ctx)` sein, damit Befehle auf
  Einstellungen und Dienste zugreifen, ohne Platzhalter.
- `Document.text` hat immer LF; Kodierung und Zeilenende (`eol`) gelten erst beim Schreiben.
  „Geändert?“ ist damit ein Textvergleich, und kein Editor muss das Zeilenende der Datei kennen.
- Die Menüleiste ist HTML aus dem Menümodell (nicht das native Electron-Menü): Sperren, Haken
  und Kürzel kommen aus demselben Modell wie Symbolleiste und Kürzel, ohne Umweg über IPC.
- Der Compilerpfad ist eine Einstellung der IDE und reist mit jedem Aufruf zum Dienst
  `toolchain`; der Dienst selbst hat keinen Zustand außer einem Cache.
- Ein Dokument ohne Datei behält seinen Text im Speicher; Temp-Ordner je Tab (Entscheidung 3)
  kommen mit P1/P3, wenn es zum Bauen etwas zu schreiben gibt.

### P1 — Dateien ✓ (2026-09-29)
Neu, Öffnen (mehrere Dateien), Schließen, Alle schließen, Speichern (unter, alle), Tabs mit
Änderungsmarke, Strg+Tab, zuletzt geöffnet (10), Sicherungskopien `_bakN`, Rückfrage beim Schließen
und Beenden (auch mit dem Kreuz des Fensters), Start mit Dateiname, doppelte Datei erkennen
(ohne Rücksicht auf Groß-/Kleinschreibung), namenlose Dokumente (`scratch`), Fenstertitel mit dem
Pfad, Willkommensansicht ohne offene Datei. Alles in der Erweiterung `files`
(`ide/src/extensions/files/`), dazu die Dienste `files`, `dialog`, `host` und `window` im
Main-Prozess und `core/encoding.js`, `core/state.js`.

**Dateikodierung war die erste Falle** und ist gelöst: `.bb`-Dateien sind Bytes (Windows-1252),
Monaco denkt in UTF-16. Gelesen wird verlustfrei (BOM → UTF-8 mit BOM; gültiges UTF-8 mit
Nicht-ASCII → UTF-8; sonst Windows-1252, das jedes der 256 Bytes kennt), geschrieben in derselben
Kodierung mit dem Zeilenende der Datei. Zeichen, die die Kodierung nicht kennt (etwa „→“ in
Windows-1252), werden nicht ersetzt: die IDE fragt, ob als UTF-8 gespeichert werden soll.
**Geprüft durch:** alle 256 Bytes, Umlaut-Datei, UTF-8 mit/ohne BOM, ungültiges UTF-8, 1-MB-Datei
(`test/unit/encoding.test.js`); Öffnen → Ändern → Speichern ergibt nur die geänderte Stelle
(`files-extension.test.js`); Speichern in der echten Oberfläche schreibt `Größe €` als
`47 72 F6 DF 65 20 80` mit CRLF (`ui-smoke.js`).

**Beim Bauen entschieden:**
- Gemischte Zeilenenden (CRLF und LF in einer Datei) kommen nach dem Speichern mit dem
  häufigeren heraus; `decodeFile` meldet `mixedEol`, die IDE warnt bisher nicht. Eine unveränderte
  Datei wird nie geschrieben, bleibt also byte-gleich.
- Schließen aller Tabs (auch beim Beenden) geht wie im Original von hinten nach vorn; bricht der
  Benutzer bei einem Tab ab, bleiben die schon geschlossenen zu.
- Dateien mit NUL-Bytes fragen vor dem Öffnen nach; Medien über den Betrachter kommen mit P4.
- Ein Speichern unter auf eine in einem anderen Tab offene Datei wird verweigert.
- Temp-Ordner je namenlosem Tab (Entscheidung 3) braucht erst das Bauen; namenlose Dokumente
  leben bis dahin im Speicher (P3).
- Zustand (zuletzt geöffnet, letzter Ordner) liegt in `state.json`, getrennt von `settings.json`.
- Neue Einstellungen: `files.backups` (2), `files.defaultEncoding`, `files.defaultEol`.

**Noch offen aus P1:** Drucken (P5), Dateien per Ziehen ins Fenster öffnen.

### P2 — Editor ✓ (2026-09-29)
Färbung in den sieben Farben der Original-IDE (Theme „Blitz3D Classic“ ist die Vorgabe, dazu Dark
und Light), Schreibweise der Schlüsselwörter, Ein-/Ausrücken markierter Zeilen (Tab, Umschalt+Tab),
Enter übernimmt die Einrückung, Suchen/Weitersuchen/Ersetzen, Ausschneiden/Kopieren/Einfügen/Alles
auswählen, das Rechtsklickmenü ist das Bearbeiten-Menü, Statuszeile `Row:12 Col:4 *`, Gliederung
funcs/types/labels unter dem Editor. Neue Erweiterungen `themes` und `outline`; `editor` und
`language-blitz` sind ausgebaut.

**Geprüft durch:** reine Logik in `test/unit/editor-logic.test.js` (Schreibweise, Gliederung,
Themes, passive Kürzel); in der echten Oberfläche (`ui-smoke.js`): Farben aus dem DOM gelesen,
Theme-Wechsel, Schreibweise beim Tippen, „Rückgängig“ ohne Endlosschleife, eine geöffnete Datei
bleibt beim Durchklicken unverändert, Zwischenablage über die echte Windows-Zwischenablage,
Rechtsklickmenü, Suchfeld, Gliederung mit Klick-Sprung.

**Beim Bauen entschieden:**
- Themes sind ein Beitragspunkt (`themes`), die Auswahl die Einstellung `workbench.theme`; ein
  Theme trägt die sieben Editorfarben, optional Monaco-Überschreibungen und CSS-Variablen der
  Oberfläche. Der Editor definiert daraus Monaco-Themes, der Workbench setzt die Oberflächenfarben.
- Die Schreibweise fasst nur Zeilen an, die der Benutzer selbst bearbeitet hat: eine geöffnete Datei
  bleibt auch beim Durchklicken byte-gleich. Kommentare, Zeichenketten und Zahlen bleiben
  unberührt; das Wort am Cursor erst, wenn der Cursor weiterrückt. Die Schlüsselwörter kommen
  aus `blitzcc +k` (neuer Dienstaufruf `symbols()`); ohne Compiler gibt es keine Korrektur.
- Kürzel können `passive` sein (nur Anzeige im Menü): Strg+X/C/V/A/Z/Y behandelt das Textfeld selbst.
- Zwischenablage über `webContents.copy/cut/paste` (Dienst `window`): Monacos eigene Aktionen
  klappen ohne echte Benutzergeste nicht, und ein Menüklick ist auf dem Weg dorthin keine mehr.
- Menüklicks nehmen dem Editor den Fokus nicht (`mousedown` wird nicht weitergegeben).
- Gliederung: eingerückte Deklarationen zählen mit, nur ganze Wörter (das Original sieht nur
  Spalte 0 und würde `typeName = 3` für einen Typ halten).
- Nicht wie das Original: Rückgängig/Wiederholen im Menü, „Find Previous“, Bracket-Färbung aus.
- Eine Schrift wie die Original-Bitmapschrift „blitz“ gibt es nicht; `editor.fontFamily` ist
  einstellbar (Vorgabe Consolas).

### P3 — Bauen und Starten ✓ (2026-09-30)
F5 (Run program), F6 (Run program again), F7 (Check for errors), Create Executable…, Program
Command Line…, Debug Enabled? (gespeichert, geht als `-d` mit), dazu Stop program (Umschalt+F5).
Vor dem Bauen werden geänderte benannte Dateien gespeichert; ein Fehler öffnet die Datei, setzt
den Cursor, zeichnet einen **Marker** in den Editor, steht im **Ausgabe-Reiter** (klickbar) und
erscheint wie im Original in einem Meldungsdialog. Namenlose Tabs bauen aus einer Datei im
Temp-Ordner. Nach dieser Phase kann man **schreiben, F5, spielen**. Erweiterung `build-run`,
Dienste `build` (Main-Prozess) und `files.scratchFile`; das Protokoll der Original-IDE steht in
`electron/build-protocol.js`.

**Geprüft durch:** Protokoll-Parser an festen Zeilen (`build-protocol.test.js`); die Erweiterung
gegen eine Plattform-Attrappe mit eingespielten Compiler-Ereignissen (`build-run.test.js`, 20
Fälle); der Runner gegen den **echten blitzcc** (`test/smoke.js`: Prüfen, Fehler mit Ort, Starten,
Arbeitsordner, Argumente); und in der echten Oberfläche (`ui-smoke.js`): F5 auf Datei und
namenlosem Tab, F7 mit Fehler → Marker/Cursor/Dialog/Ausgabe, Kommandozeile, Stopp, F6, Erstellen.

**Beim Bauen entschieden:**
- Die IDE spricht mit blitzcc genau wie die Original-IDE (`blitzide=1`, `-q [-d] [-c | -o x] datei`,
  Zeilen auf `...`, Fehler `"datei":z:s:z:s:msg`, `Executing...`); dadurch läuft sie auch gegen
  den originalen blitzcc. Fehler kommen mit Anfang **und** Ende, der Marker deckt die Spanne ab.
- Ein Programm läuft unabhängig von der IDE weiter; blitzcc wartet auf sein Ende (deshalb bleibt
  „läuft“ bis dahin sichtbar, Statuszeile „Program running“). Während es läuft, kann man weiter
  bauen (mehrere Programme gleichzeitig).
- **Stop** ist neu (Original: nur im Debugger). Beendet wird der Prozessbaum (`taskkill /T`); da
  blitzcc dann seinen Temp-Ordner nicht mehr löschen kann, räumt die IDE ihn selbst weg, beim
  Stoppen und beim Start (Ordner beendeter blitzcc-Prozesse).
- Namenlose Tabs: `%TEMP%\bltznxt-ide\scratch\<Prozess>\doc<Nr>\untitled.bb`; Zeichen, die
  Windows-1252 nicht kennt, gehen dort als UTF-8 hinein. Ein Fehler in dieser Datei erscheint im
  Tab, nicht in einer zweiten Datei. Relative Pfade und `Include` finden dort nichts, bis man speichert
  (Entscheidung 3, Abschnitt 4).
- F6 merkt sich nur benannte Dateien (`state.json`: `build.lastFile`), wie das Original.
- Die Warnung des Originals beim Erstellen mit aktivem Debug („langsamere Programme“) entfällt: bei
  uns hat `-d` keine Wirkung (KNOWN_ISSUES). Der Meldungsdialog bei Fehlern ist Vorgabe wie im
  Original, `build.errorDialog` schaltet ihn ab.
- Neu gegenüber P2: Symbolleiste komplett (Ausschneiden, Kopieren, Einfügen, Suchen, Starten), Dialog
  mit Eingabefeld (`dialogs.prompt`), Dienst `panel.show(id)`.

### Seitenleiste mit den Dateien ✓ (2026-09-30, auf Wunsch eingeschoben)
Die Original-IDE hat keine Dateiübersicht; der Plan führte sie unter „Danach“ als spätere
Erweiterung. Nach dem Ausprobieren an Friendly Fire (acht Dateien, drei Ordner) vorgezogen.
Erweiterung `explorer` (`ide/src/extensions/explorer/`), Ansichtsort `sidebar` in der Shell, Trenner
zum Ziehen (Breite wird gemerkt), Strg+B blendet aus und ein.

- **Kein Projekt, ein Ordner**: die Liste folgt der aktiven Datei — deren Ordner steht oben. Liegt die
  Datei schon im gezeigten Ordner (ein Include im Unterordner), bleibt sie stehen; ein namenloser
  Tab ändert nichts. „Open Folder…“ (Datei-Menü) wählt einen Ordner fest, der Pin-Knopf löst ihn.
- Klick öffnet die Datei; Bilder, Klänge, Modelle im Standardprogramm (Dienst `shell`, nur für
  Medienformate — ein Klick startet nie ein Programm). Pfeiltasten, Enter.
- Ausgeblendet (`explorer.hide`): `*.exe`, `*.dll`, `*.bb_bak*`, `.git`, `__pycache__` u.a.
- Aktualisiert beim Speichern, nach einem Bau, beim Zurückkehren ins Fenster und auf Befehl — ohne
  Dateiwächter. Aufgeklappte Ordner werden gemerkt.
- Noch nicht: Neue Datei/Ordner, Umbenennen, Löschen, Kontextmenü, Ziehen und Ablegen.

### P4 — Hilfe
HTML-Tab mit Start/Zurück/Vor (Strg+H), F1-Schnellhilfe (Signatur in der Statuszeile), zweites F1
öffnet die Befehlsseite, Link auf `.bb` öffnet im Editor. Ort der Hilfe einstellbar (Original:
`<Blitz>\help`); ohne Hilfe funktioniert alles andere. Medien-Dateien werden an einen Betrachter
übergeben (`mediaview.exe`, wenn vorhanden).

### P5 — Einstellungen und Politur
Einstellungsseite aus den Schemata, Import `blitzide.prefs`, Schrift/Farben/Tabbreite/
Sicherungsanzahl/Blockcursor, Symbolleiste ein/aus (Umschalt+Esc), Fenstergröße merken, Drucken,
„Über“. Paketierung als installierbare Anwendung (offene Frage: Werkzeug).

### P6 — Paritätsprüfung
Zeile für Zeile Abschnitt 1 durchgehen, Original und BLTZNXT-IDE nebeneinander (Original-IDE gibt
es lokal, `F:\dev\Blitz3D`, und die Testinstallation mit BLTZNXT). Beispiele der Original-Samples
(BirdDemo, blox-n-balls, Friendly Fire) schreiben, bauen, starten. Abweichungen sind entweder Fehler
oder eine dokumentierte Entscheidung.

### P7 — Debugger (braucht den Compiler)
**Konzept und Stand: [DEBUGGER.md](../DEBUGGER.md)** (entschieden 2026-12-06, Laufzeit und IDE
zusammen). Gebaut: Haltepunkte, Schritte, Variablen, Aufrufliste und Debug-Log (DB5), Überwachen,
Werte unter dem Mauszeiger und Gehe zur Definition (DB6). Der ursprüngliche Plan:
- Compiler/Laufzeit: `-d` erzeugt Anweisungs- und Funktionsmarken, ein Kanal (stdio oder Pipe)
  meldet `stmt`, `enter`, `leave`, `log`, `error` und nimmt `run`, `stop`, `step*`, `end` an.
  Laufzeitfehler mit Zeile gibt es dank BUG-Politik schon auf stderr.
- Laufzeit und IDE gehören zum selben Release (Nutzer 2026-12-06), ein gemeinsames Konzept.
- IDE: Debugger als Erweiterung: Schritt-Befehle, aktuelle Zeile im Editor, Aufrufliste,
  Variablenbaum, Debug-Log. Setzt erst auf, wenn die Kanalbeschreibung steht.

### Danach (jeweils eine Erweiterung, keine Reihenfolge)
Sprung zur Definition und Vervollständigung eigener Funktionen/Typen über `Include`-Grenzen,
Ordnerübersicht, Haltepunkte, Snippets, Formatierer, Erweiterungen von außen,
mehrere Fenster, Git-Anzeige, Live-Vorschau von Medien.

### IDE-Update: was über die Blitz3D-IDE hinausgeht

Das IDE-Update (nach dem Network- und dem Debugger-Update) bringt vor
allem Dinge, die die Original-IDE nicht hatte. P8 und P9 hängen nicht an P4–P7 und dürfen vorher
kommen; P8 zieht dafür die Einstellungsseite aus P5 vor. Reihenfolge: P8, dann P9; P10 ist ein
eigenes Update.

### P8 — Editor-Themes und Einstellungsseite
Vorbild sind die alternativen BlitzMax-IDEs, in denen man komplette Editor-Themes bauen konnte.
Die Grundlage steht schon: ein Theme ist ein Datenbeitrag zum Punkt `themes`
(`src/core/themes.js`: sieben Editorfarben des Originals, optional `monaco` und `ui`).
- **Mehr Farbklassen.** Heute teilen sich Schlüsselwörter und eingebaute Befehle eine Farbe
  (`keyword` / `type.identifier`). Neu unterscheidbar: Schlüsselwörter, eingebaute Befehle, eigene
  Funktionen, Types, Konstanten, Labels, Operatoren; dazu Auswahl, aktuelle Zeile, Zeilennummern,
  Cursor, Einrückungslinien. Fehlt eine neue Farbe, wird sie aus den sieben Grundfarben abgeleitet
  — die drei vorhandenen Themes und `blitzide.prefs` bleiben damit gültig.
- **Oberfläche mitfärben**: Menü, Symbolleiste, Reiter, Seitenleiste, unteres Panel, Statuszeile
  über die `ui`-Variablen; ein Theme ohne `ui` erbt hell oder dunkel nach `dark`.
- **Schrift** gehört dazu (Familie, Größe, Zeilenhöhe), Tabbreite und Blockcursor bleiben
  Editor-Einstellungen.
- **Theme-Dateien**: JSON im Benutzerordner (`themes/*.json`), beim Start geladen und bei Änderung
  neu eingelesen; Import und Export, damit man sie weitergeben kann. Reine Daten, kein Code —
  Weitergeben ist ungefährlich. Ungültige Dateien werden mit Meldung übergangen (`validateTheme`),
  nie mit Absturz.
- **Einstellungsseite** (aus P5 vorgezogen): aus den Schemata der Erweiterungen erzeugt, als Tab;
  Bereich *Theme* mit Auswahl, Farbwählern je Klasse und **Live-Vorschau** an einem festen
  Beispielprogramm. „Als neues Theme speichern“ legt eine Kopie an; eingebaute Themes bleiben
  unverändert.
- **Import `blitzide.prefs`** (Farben, Schrift, Tabbreite) als eigenes Theme „Blitz3D (importiert)“.
- Tests: Kern (Ableitung, Prüfung, Laden) mit `node --test`; Einstellungsseite und Umschalten im
  UI-Test.

**Stand 2026-11-28 (Zweig `ide-update`, nicht committet):** umgesetzt; `npm test` 172/172, Smoke und UI-Test (131 Prüfungen, davon 6 für die Einstellungsseite) grün.
- `core/themes.js`: zwölf weitere Klassen (`EXTRA_COLORS`) mit Ableitung, Oberflächen-Vorgaben
  `UI_DARK`/`UI_LIGHT`, Theme-Dateien (`parseThemeFile`, `serializeTheme`, Format 1).
- Färbung: Befehle (`command`), Labels und Operatoren per Monarch; eigene Funktionen, Types,
  Konstanten und Sprungziele als **semantische Token** (`language-blitz/semantic.js`). Types nur an
  Type-Stellen (`p.Punkt`, `New`, `Each`, `First`, `Last`), weil Blitz die Namensräume trennt.
  Deklarationen kommen aus allen offenen Dateien — Includes über Dateigrenzen kommen später.
  Nebenbei behoben: Zeichenketten mit `\` („C:\daten\“) beendeten die Färbung nicht; Klammern
  wurden trotz abgeschalteter Klammerpaar-Färbung gelb.
- Theme-Dateien: Main-Dienst `themes` (`<Benutzerordner>/themes/*.json`, beobachtet), Befehle
  Import/Export/Ordner öffnen; ohne Backend im kleinen Speicher der Plattform.
- **Seiten als Reiter**: Dokumente mit `kind: 'page'`; Kontext `tab.active` und `page.id`,
  `document.active` heißt jetzt „ein Text ist vorne“. Die Hilfe (P4) kann darauf aufsetzen.
- Einstellungsseite (Erweiterung `settings`, *File › Settings…*, Strg+,): Theme-Bereich und alle
  übrigen Einstellungen aus den Schemata. Ein mitgeliefertes Theme bleibt unverändert, die erste
  Änderung legt eine Kopie an.
- **Schrift bleibt Einstellung, nicht Teil des Themes** (anders als oben geplant): ein
  weitergegebenes Theme soll niemandem die Schrift umstellen. Neu: `editor.lineHeight`.
- Import `blitzide.prefs`: sieben Farben als Theme „Blitz3D (imported)“, dazu Tabbreite,
  Blockcursor und Schrift (außer der Bitmapschrift „blitz“).
- Datei-Dialoge (2026-11-29): Theme-Import/-Export und `blitzide.prefs` laufen im UI-Test über
  die Knöpfe der Einstellungsseite, mit dem, was die IDE dem System-Dialog mitgibt (Titel, Filter,
  vorgeschlagener Name); dazu Rückfrage bei vorhandener id, kaputte Datei, Abbrechen,
  unvollständige `blitzide.prefs` (Windows-1252, CRLF). Behoben: Export und Prefs-Import trugen
  den Menütext mit „...“ als Fenstertitel. Eine weitergegebene Datei bringt ihre `id` mit; die
  gilt beim Import, nicht der Dateiname.
- Deutsch als Zweitsprache: siehe P8b.

### P8b — Deutsch als Zweitsprache ✓ (2026-11-30)
- **Einstellung `workbench.language`**: `auto` (Vorgabe, folgt der Systemsprache, sofern es für
  sie Texte gibt — sonst Englisch), `en`, `de`. Auswahl auf der Einstellungsseite, Sprachnamen in
  ihrer eigenen Sprache. Wirkt sofort: Menü, Symbolleiste, Reiter, Statuszeile, Seitenleiste;
  Seiten, die ihre Texte beim Einhängen bauen (Einstellungen, Projekt), tragen
  `remountOnLanguage` und werden von der Shell neu eingehängt.
- **Eine Sprache = eine Erweiterung**: `locale-de` bringt nur die Tabelle. Der Test
  `test/unit/i18n-de.test.js` verlangt jeden englischen Schlüssel mit denselben Platzhaltern und
  prüft, dass jeder feste Schlüssel im Quelltext einen englischen Text hat.
- **Beschreibungen der Einstellungen sind Schlüssel** (`setting.<key>`), Anzeigewerte einer
  Auswahl `setting.<key>.<wert>`. Fremde Erweiterungen dürfen weiter fertigen Text geben.
- **Prüfmeldungen** von Projekt- und Theme-Dateien (`validateProject`, `parseThemeFile`, ...)
  nehmen ein `t`; ohne gelten die englischen Texte (vorher fest deutsch, auch in der englischen
  Oberfläche). Dateifilter der Dialoge übersetzt.
- Die Texte von `editor` und `workbench` liegen in `messages.js`, damit der Test sie ohne Monaco
  bzw. ohne `package.json`-Import laden kann.
- Bleibt Englisch: was der Compiler meldet (Phasen, „Executing...“, Fehler), Monacos eigenes
  Suchfeld, das Beispielprogramm der Theme-Vorschau. UI-Test: `--lang=en-US`, damit `auto` auf
  jedem System Englisch ergibt; `UI_ONLY=Language,...` wählt Szenarien aus.

### P9 — Projekte
BLTZNXT fügt der Blitz3D-Idee ein Projektsystem hinzu — **optional**. Ohne Projekt bleibt alles
wie in P1–P3 (Arbeitsordner = Ordner der Datei, namenlose Tabs im Temp-Ordner); ein eigenes Icon
muss man dann selbst über die Schalter von `blitzcc` setzen, Steam gibt es nicht.
- **Projektdatei `<name>.bltzprj`** im Projektordner, JSON, mit Formatversion. Pfade relativ zur
  Projektdatei. Inhalt: Name, Hauptdatei, EXE-Name und Ausgabeordner, Icon, Versionsangaben
  (Version, Produktname, Hersteller, Copyright), Kommandozeile, Debug an/aus; Abschnitt `steam`
  vorgesehen, aber erst mit P10 belegt. Unbekannte Schlüssel bleiben beim Speichern erhalten.
  Was nur die IDE angeht (offene Reiter, Cursor), steht im Zustand, nicht in der Projektdatei — die
  Datei bleibt so ruhig, dass sie gut in Git liegt.
- **Menü Datei**: *Neues Projekt…* (Name, Ordner, optional Icon; legt Ordner, `.bltzprj` und eine
  leere Hauptdatei an), *Projekt öffnen…*, *Projekt aus aktueller Datei…* (macht ein bestehendes
  Programm zum Projekt; erste Fälle: Friendly Fire, BLTZCRFT), *Projekt schließen*, zuletzt
  geöffnete Projekte. *Projekteinstellungen…* öffnet einen Tab, der aus einem Schema erzeugt
  wird wie die Einstellungsseite aus P8.
- **Ein Projekt zur Zeit.** Fenstertitel zeigt den Projektnamen, die Seitenleiste den
  Projektordner, die offenen Reiter des Projekts kommen beim Öffnen wieder.
- **F5/F6/F7 bauen im Projekt immer die Hauptdatei**, nicht den aktiven Reiter (bei vielen
  Includes startet man sonst aus Versehen `waffen.bb`). *Programm erstellen…* schlägt EXE-Name und
  Ausgabeordner aus dem Projekt vor. Ohne Projekt wie im Original.
- Eine `.bb` aus einem Projektordner öffnet sich als gewöhnliche Datei; die IDE lädt kein Projekt
  von selbst. Eine `.bltzprj` öffnet sich als Projekt (Dialog, Ziehen, Kommandozeile).
- **Compiler: nur Schalter** (Frage 7). Die IDE übersetzt die Projektdatei in Schalter;
  `blitzcc` kennt keine Projekte. Neu in `blitzcc`, Namen noch festzulegen:
  - `-icon "datei"` — `.ico` oder `.png` (PNG wird in ein ICO mit mehreren Größen umgerechnet,
    `stb_image` ist schon da). Windows: Ressource per `windres` aus der MinGW-Werkzeugkette in die
    EXE, dazu dasselbe Bild als Fenster-Icon. Linux: Fenster-Icon über SDL aus eingebetteten Daten
    (Programmdateien haben dort kein Icon).
  - Versionsangaben als Windows-`VERSIONINFO` in derselben Ressource; unter Linux ohne Wirkung.
  - Die IDE fragt ab, ob der Compiler die Schalter kennt (Toolchain-Adapter, Abschnitt 2), und
    meldet es, statt einen Fehler von einem Original-`blitzcc` zu erzeugen.
  - Compiler-Änderung → volle Testsuite.
- Tests: Lesen/Schreiben/Migration der Projektdatei und Übersetzung in Schalter im Kern; Smoke
  gegen echten `blitzcc` mit `-icon` (Ressource in der EXE prüfen); UI-Test Neues Projekt → F5.

**Stand 2026-11-28 (Zweig `ide-update`, nicht committet):**
- Kern `core/project.js` (Format 1, unbekannte Schlüssel bleiben, Pfade relativ, `projectSwitches`
  lässt aus, was der Compiler nicht nennt, und meldet es). Die Fähigkeiten des Compilers liest der
  Dienst `toolchain` aus `blitzcc -h` (`info.switches`).
- Erweiterung `projects`: Menü wie oben, *Recent Projects*, Reiter je Projekt im Zustand
  (`projects.tabs`; beim Beenden eingefroren, damit das Schließen aller Reiter sie nicht löscht),
  Seitenleiste per `explorer.setRoot`, Fenstertitel „Datei - Projekt - BLTZNXT IDE“. Eine
  `.bltzprj`, die als Datei geöffnet wird (Dialog, Kommandozeile), öffnet das Projekt.
- Projekteinstellungen als Seite (`page.id == 'project'`), jedes Feld speichert beim Verlassen,
  Ungültiges wird am Feld gemeldet. Steam steht als Abschnitt mit Hinweis auf das eigene Update da.
- Bauen: F5/F6/F7 im Projekt immer die Hauptdatei (auch von einer Seite aus), Schalter vor der
  Quelldatei; *Program › Command Line* gehört dann dem Projekt; *Create Executable* schlägt
  `<Ausgabeordner>/<Name>.exe` vor und legt den Ordner an. Neuer Main-Dienst `files.mkdir`.
- `blitzcc`: `-icon`, `-version`, `-product`, `-company`, `-copyright`. PNG → Byte-Feld in eigener
  Übersetzungseinheit, die Laufzeit setzt das Fenster-Icon (`bb_apply_app_icon_`, alle Systeme);
  Windows: Ressource über `windres` (Icon der EXE, PNG in ICO-Hülle; `VERSIONINFO` in der
  ANSI-Codepage wie argv). Temporäres in `%TEMP%/bltznxt-res-<pid>`, danach weg. Das Release-Paket
  nimmt `windres.exe` und `cc1.exe` (Präprozessor von windres) mit. Test in `tests/run_tests.sh`
  mit `tests/res_info.ps1`. Unter Linux setzt nur ein PNG das Fenster-Icon; Versionsangaben gibt es
  dort nicht.
- Geprüft 2026-11-29: `npm test` 178/178, volle Compiler-Suite 435/435, UI-Test 144/144 (mit
  Szenario Projekt: anlegen, Einstellungen, F5, EXE mit Icon und Version, Reiter beim Wiederöffnen,
  Projekt aus Datei). Dabei behoben: Feldänderungen werden nacheinander gespeichert (sonst
  überschrieben schnelle Änderungen einander), und die vordere Datei wird beim Wechsel sofort
  gemerkt, nicht erst im verzögerten Speichern der Reiter. Offen: Linux-Build von `-icon` ungeprüft.

### P11 — Community-Pakete, Stufe 1 ✓ (IDE-Update, entschieden und gebaut 2026-11-30)
Ziel: Jemand baut ein Theme oder eine Übersetzung (etwa ein Brasilianer eine spanische), bietet
die Datei irgendwo zum Herunterladen an (Discord, Forum, GitHub), und andere installieren sie.
Stufe 2 (Katalog/Galerie, Browser in der IDE, Updates aus dem Netz) ist ein eigenes späteres
Update, zusammen mit dem Plugin-System.
- **Format `.bltzpkg`** (entschieden): eine JSON-Datei, reine Daten, nie Code.
  `{ "bltzpkg": 1, "id", "name", "version", "author", "license"?, "description"?, "homepage"?,
  "ide"?, "themes": [ ... ], "languages": [ { "code", "name", "messages": {...}, "source"? } ] }`.
  Ein Paket darf mehrere Themes und Sprachen tragen; es ist die Einheit für Installieren und
  Entfernen.
- **Installieren ohne Dateizuordnung** (entschieden): Knopf auf der Einstellungsseite, Ziehen ins
  Fenster, „Öffnen mit...“ / Kommandozeile (die IDE erkennt `.bltzpkg` wie `.bltzprj`). Vor dem
  Installieren eine Rückfrage mit Name, Version, Autor, Lizenz und Inhalt. Installierte Pakete
  liegen unverändert in `<Benutzerordner>/packages/`.
- **Vorrang der Themes**: mitgeliefert < Paket < eigene Datei. Ein Paket-Theme ist wie ein
  mitgeliefertes schreibgeschützt; die erste Änderung legt eine eigene Kopie an.
- **Sprachen**: die Sprachauswahl listet alle vorhandenen Tabellen (Name aus `language.name`).
  Paket-Texte gewinnen über eingebaute derselben Sprache. Texte mit falschen Platzhaltern
  werden verworfen (Englisch statt kaputtem Text) und gemeldet; leere gelten als unübersetzt.
  Angezeigt wird die Vollständigkeit („Español — 94 %“).
- **Übersetzungsvorlage**: exportiert ein Paket mit allen Schlüsseln — `source` enthält jeweils
  den englischen Text, `messages` die vorhandene Übersetzung oder "". So geht auch das
  Nachpflegen einer älteren Übersetzung.
- **Theme als Paket exportieren**, mit Autor, Version und Lizenz (Formular-Dialog).
- **Tastenkürzel** werden in der Anzeige übersetzt (Strg, Umschalt).
- Stabilität: veröffentlichte Textschlüssel werden nicht umbenannt — sonst verlieren alle
  Übersetzungen den Text.
- Umgesetzt: `core/packages.js` (Format, Prüfung, Vollständigkeit, Vorlage), Dienst `packages` im
  Main-Prozess (gemeinsame Grundlage mit `themes`: `electron/services/user-folder.js`), Erweiterung
  `packages`, Abschnitt „Pakete“ der Einstellungsseite, Formular-Dialog (`dialogs.form`), Ziehen ins
  Fenster (Befehl `file.openPaths`, Pfad über `webUtils` im Preload), Sprachauswahl über `choices`
  statt `enum`, `formatKey`. Nebenbei behoben: `ctx.i18n.add` gab keine Abmeldefunktion zurück.
  Tests: `test/unit/packages.test.js`, UI-Szenario `Packages`.
- Offen für Stufe 2: Katalog, Galerie auf der Website, Browser in der IDE, Updates aus dem Netz;
  eine Anleitung für Übersetzer (Website/Handbuch).

### Nachträge zum IDE-Update (Nutzer 2026-11-30, nach dem ersten Ausprobieren)
Sechs Punkte, die nicht im Plan standen, aber ins IDE-Update gehören. Reihenfolge (entschieden
30.11.): P12 → P13 → P14/P15 → P16 → P17; jeder Schritt ein eigener Commit mit eigenen Tests (Unit + UI-Szenario).
Befund vom 30.11. jeweils dabei.

#### P12 — Fehler: IDE schließt sich beim Schließen der Einstellungen ✓ (untersucht 2026-11-30)
- Gemeldet: Einstellungsseite über den Schließen-Knopf zu → die ganze IDE ging zu.
- Befund: im Browser nicht nachstellbar (Reiter-× schließt nur die Seite, auch nach Theme-Änderung).
  Electron beendete sich normal (Code 0), also kam ein reguläres Fensterschließen, kein Absturz.
- Geklärt 30.11.: es war das **× am Reiter** „Einstellungen“.
- Untersucht 30.11.: auch in Electron mit echten Mausereignissen nicht nachstellbar (fünf Abläufe:
  nur öffnen/schließen, Theme kopieren, Theme wählen, mit offener Datei, Farbe ändern). Die IDE
  war vom Agenten als Hintergrundprozess seiner Shell gestartet; sie endete in derselben Sekunde,
  in der dort ein Befehl lief (Zeitstempel ide-Ordner, Vite-Log, Task-Ende). Wahrscheinlichste
  Ursache: von außen beendet, nicht die IDE. Nicht bewiesen.
- Damit es beim nächsten Mal sicher beantwortet ist: **Sitzungsprotokoll** `<Benutzerordner>/ide.log`
  (`electron/services/session-log.js`): Start, Schließen durch das System (Fenster-×, Alt+F4),
  Schließen durch die IDE mit Grund (menu/window), Absturz der Seite, „hängt“, Beenden von außen
  (SIGHUP/SIGINT/SIGTERM), Ende. Nur Gründe, keine Inhalte; kürzt sich selbst.
- UI-Szenario `SettingsClose`: Reiter-× per echtem Mausklick in drei Lagen, Fenster bleibt offen;
  Gegenprobe Datei > Beenden steht mit Grund im Protokoll.

#### P13 — IntelliSense: Vorschläge, die wirklich helfen ✓ (2026-11-30)
- Befund: Es gibt eine Vervollständigung, sie kennt aber nur Schlüsselwörter und die Befehle aus
  `blitzcc +k` — eigene Funktionen, Types, Konstanten, Globals, Variablen und Labels nie
  („No suggestions“ bei `Mei` für `MeineFunktion`). Ob die Befehle in Electron ankommen, prüfen.
- Umfang:
  - eigene Deklarationen aus der Datei und ihren `Include`s (`semantic.js` liest sie schon für
    die Färbung): Functions mit Parametern, Types, Const, Global, Local, Dim, Labels nach
    `Goto`/`Gosub`/`Restore`
  - Variablen der aktuellen Funktion und des Hauptprogramms (aus Zuweisungen), mit Kennzeichen
    `%#$`
  - Felder nach `\` (`b\x`), wenn der Type der Variable bekannt ist (`b.Ball`); Types nach `New`,
    `Each`, `First`, `Last`, `.`
  - Parameterhilfe (Signatur beim Tippen von `(` bzw. Leerzeichen nach dem Befehl), für Befehle
    und eigene Funktionen, aktueller Parameter hervorgehoben
  - Schreibweise wie deklariert; Befehle mit Signatur als Detail
- Monacos eigene Texte („No suggestions“) bleiben englisch — eigener Punkt, falls nötig.
- Umgesetzt: `language-blitz/intel.js` (rein, getestet): `scanProgram` (Functions mit Parametern,
  Vorgaben und Rückgabetyp, Types mit Feldern, Const, Global, Dim, Labels, Includes, Locals je
  Funktion, Variablen des Hauptprogramms mit Type aus `x.Type`), `completionContext` (nichts in
  Kommentar/Zeichenkette/Deklaration, Felder nach `\` auch über Ketten, Types, Labels),
  `callAt` (Befehl ohne Klammern, Funktion mit Klammern, verschachtelt). In Funktionen gibt es
  nur deren Locals und Parameter, dazu Globals — wie Blitz es sieht. `Include`-Dateien werden
  gelesen, auch wenn sie nicht offen sind (verschachtelt, relativ zur Hauptdatei).
- `blitzcc +k` unterscheidet jetzt Befehl und Funktion mit Rückgabe (`call`, `ret`): ein Befehl
  am Anweisungsanfang wird ohne Klammern eingefügt, eine Funktion (`LoadImage`) mit — vorher kam
  `LoadImage file$` auch mitten in einen Ausdruck. Optionale Parameter werden keine Tabstops.
- Befehle kamen in Electron an; was fehlte, waren die eigenen Deklarationen.
- Tests: `test/unit/intel.test.js`, UI-Szenario `IntelliSense` (echter Compiler, Include-Datei
  nicht offen, Felder, Parameterhilfe).

#### P14 — Sprungliste: Labels, Functions, Types, ... ✓ (2026-11-30, zusammen mit P15)
- Befund: Es gibt sie schon als Reiter „Übersicht“ im unteren Panel (Functions/Types/Labels wie
  im Original) — offenbar nicht auffindbar. Ohne offene Datei ist das Panel zu.
- Entschieden 30.11.: **eigene rechte Seitenleiste** neben dem Editor (wie in der Blitz3D-IDE),
  ein-/ausblendbar und in der Breite ziehbar.
- Umfang: Filterfeld, dazu Const/Global, Klick springt;
  Strg+Umschalt+O „Gehe zu Symbol“ über Monacos Symbolanbieter (bringt Suche und Brotkrumen
  mit).
- Umgesetzt: Shell mit Ort `sidebar-right` (eigene Ziehleiste, Breite gemerkt, Einstellung
  `workbench.showRightSidebar`, Bearbeiten > Sprungliste anzeigen, Strg+Alt+B). Erweiterung
  `outline` dorthin umgezogen: Abschnitte Functions, Types, Labels, Konstanten, Globals mit Anzahl,
  zuklappbar (gemerkt), Filterfeld (Enter springt zum ersten Treffer, Esc leert), die Function
  mit dem Cursor hervorgehoben. Liest mit dem IntelliSense-Scanner; der alte Mini-Parser
  `outline/parse.js` ist entfernt. „Gehe zu Function/Type/Label...“ (Strg+Umschalt+O) über einen
  Symbolanbieter. Brotkrumen hat das eigenständige Monaco nicht.

#### P15 — Code einklappen ✓ (2026-11-30)
- Befund: keine Faltung definiert (Monaco faltet nur nach Einrückung).
- Umfang: Function…End Function, Type…End Type, mehrzeilige If/Select/For/While/Repeat, Blöcke
  zusammenhängender Kommentarzeilen.
- Entschieden 30.11.: **keine eigene Marken-Syntax** — ein Block aufeinanderfolgender
  Kommentarzeilen (erste bis letzte Zeile mit `;`) ist einklappbar, die erste Zeile bleibt lesbar.
  Wer einen Bereich benennen will, schreibt ihn in diese erste Kommentarzeile.
- Gemeinsamer Struktur-Scanner mit P14 (`language-blitz`), einmal je Änderung.
- Umgesetzt: `language-blitz/structure.js` (rein, getestet) liefert die Bereiche, ein
  Faltanbieter gibt sie an Monaco; Pfeile immer sichtbar; Bearbeiten > Alles einklappen / Alles
  ausklappen. Einzeiliges If (auch ohne Then) stört nichts: ein If ohne EndIf fällt weg, sobald der
  umgebende Block schließt. Der Block endet mit seiner End-Zeile (sie wird mit eingeklappt).
  Kürzel mit +/- bewusst nicht (hängen am Tastaturlayout); an der Cursorstelle gelten Monacos
  Strg+Umschalt+[ / ].
- Tests: `test/unit/structure.test.js`, UI-Szenario `JumpList` (prüft über Monacos Faltmodell,
  nicht das DOM — ein verstecktes Fenster zeichnet Zeilen verzögert).

#### P16 — Theme: fett, kursiv, unterstrichen je Farbklasse ✓ (2026-12-01)
- Befund: Themes kennen nur Farben.
- Umfang: im Theme je Klasse ein Schriftschnitt (`styles: { function: "bold", comment: "italic" }`),
  an Monaco als `fontStyle` (auch für die semantischen Klassen); auf der Einstellungsseite je
  Farbzeile Schalter **F** / *K* / U; Vorschau; Theme-Dateien und Pakete tragen es mit; alte
  Themes bleiben gültig.
- Umgesetzt: `core/themes.js` — `STYLE_CLASSES` (die zwölf Textklassen, keine Flächen),
  `FONT_STYLES` (`bold italic underline`), `parseFontStyle`, `completeStyles`; Prüfung meldet
  unbekannte Wörter („bolt“), unbekannte Klassen stören nicht (neuere Themes). Jede Monaco-Regel
  trägt ihren Schnitt ausdrücklich (`''` = normal), sonst erbten alle den von „Normaler Text“.
  Theme-Datei bleibt `format: 1` (ältere IDEs lesen `styles` einfach nicht). Einstellungsseite:
  Schalter mit `aria-pressed`, Englisch B/I/U, Deutsch F/K/U; die Beschriftung der Zeile zeigt
  den Schnitt gleich mit; Zeilen ohne Schalter halten den Platz frei. Alles aus → `styles`
  verschwindet aus dem Theme.

#### P17 — Kontextmenü in der Dateiliste ✓ (2026-12-01)
- Befund: Die Seitenleiste hat kein Kontextmenü; der Dateidienst kann anlegen und schreiben, aber
  nicht umbenennen oder löschen.
- Umfang: Rechtsklick auf Ordner/Datei/leere Fläche: Neue Datei..., Neuer Ordner..., Umbenennen
  (F2), Löschen (Entf) — **in den Papierkorb** (`shell.trashItem`), mit Rückfrage; dazu „Im
  Dateimanager zeigen“, „Pfad kopieren“. Offene Reiter folgen einer Umbenennung; eine geänderte,
  ungespeicherte Datei wird nicht gelöscht ohne Rückfrage. Main-Dienst `files`: `rename`, `trash`
  (nur innerhalb des angezeigten Ordners).
- Umgesetzt: Main-Dienst `files` mit `createFile`, `createDir`, `rename`, `trash` — jeweils mit
  dem gezeigten Ordner als Grenze (nie er selbst, nie außerhalb), Vorhandenes wird nie
  überschrieben (nur die Schreibweise ändern geht). Dienst `shell`: `showInFolder`, `copyText`.
  Shell: `menus.popup` kann jetzt auch Menüs, die nicht in der Leiste stehen
  (`buildMenus(deps, id)`); Kern: `documents.move` (neuer Ort, Stand des Textes bleibt).
  Dateiliste: Rechtsklick auf der leeren Fläche zeigt kein Umbenennen/Löschen; Namen werden für
  Windows geprüft (Zeichen, Punkt/Leerzeichen am Ende, CON/NUL/...), ein vorhandener Name fragt
  neu. Löschen: Reiter ohne Änderungen gehen mit, **geänderte bleiben offen** (Rückfrage nennt
  sie, Speichern legt die Datei wieder an). F2/Entf behandelt die Liste selbst, nur mit Fokus auf
  einer Zeile; im Menü stehen sie als Anzeige-Kürzel (`passive`). UI-Szenario
  `FileContextMenu` mit echter Maus, Papierkorb und Dateimanager dort ersetzt; `UI_SHOT=Ordner`
  legt Bildschirmfotos ab (Fenster dann offscreen, ohne sichtbares Fenster).
- Nicht enthalten: Projektdateien (`.bltzprj`) folgen einer Umbenennung ihrer Hauptdatei nicht;
  die Liste der zuletzt geöffneten Dateien auch nicht.

### P10 — Steam (eigenes Update, nur mit Projekt)
**Konzept seit 2026-12-07 in [STEAM.md](../STEAM.md)** (Entscheidungen getroffen); was dort steht, geht vor. **Umgesetzt** in ST3–ST6 (Einrichten, Projekt, Spielordner, Upload), Release 0.11.0 „The Steam Update“, experimentell.

Kein Teil des IDE-Updates. Laut `VISION.md` gehören Plattform-Dienste ins **Plugin-System**
(Ersatz für Userlibs), nicht in den Kern — Steam wäre dessen erster Fall, also kommt zuerst das
Plugin-System. Vorher ein Konzept wie `NETWORK.md`: Befehlsumfang (Errungenschaften, Statistiken,
Cloud-Speicher, Overlay, Ranglisten, Lobbys/Relais), Laden von `steam_api` erst zur Laufzeit
(Programme laufen auch ohne Steam), C-Schnittstelle des SDK wegen MinGW, Rückrufe je Bild
(z. B. in `Flip`), **Lizenzfrage** (dürfen SDK-Header ins Repo, oder lädt jeder das SDK selbst?).
Entwickelt und getestet mit Valves Test-App-ID 480. Anteil der IDE: Abschnitt `steam` in der
Projektdatei (App-ID), beim Bauen `steam_appid.txt` und die Laufzeit-DLL neben die EXE.

**Umfang und Reihenfolge (Nutzer 2026-12-02):** Das Steam-Update hat zwei Ziele:
1. Nutzer können in **ihren eigenen Spielen** das Steam-Framework (Steamworks) verwenden.
2. Es **hilft beim Veröffentlichen** auf Steam (z. B. Release-Build ohne Debug, `steam_appid.txt`
   und DLL nur für Tests, Depot-/Build-Skripte für SteamPipe, Prüfliste für die Store-Seite —
   Einzelheiten im Konzept).

Voraussetzung sind der **Debugger** und der **Debugger in der IDE**; Reihenfolge damit:
Debugger-Update → Debugger in der IDE → Steam-Update. **Seit 2026-12-06 (Nutzer):** Speed,
Debugger und Debugger in der IDE (P7) sind ein gemeinsames Release, das „Debugger Update“ 0.10.0;
das Konzept für Laufzeit und IDE entsteht zusammen. Danach Steam. Das Plugin-System wird vorgezogen und
jetzt geplant und gebaut (Nutzer 2026-12-02); Konzept in [PLUGINS.md](../PLUGINS.md).

---

## 4. Entschiedene Fragen (2026-09-29)

1. **Hilfe: beides, Original zuerst.** Die IDE nutzt die Original-Hilfe (`help\`), wenn sie sie
   findet; der Pfad ist einstellbar. Zusätzlich erzeugt sie aus `blitzcc +k` eine eigene Kurzhilfe
   (Signaturen für F1, Befehlsliste), damit sie auch ohne Blitz3D-Installation nützlich ist. Die
   Original-Seiten liefern wir nicht aus. Eine eigene Volldokumentation ist eine spätere Erweiterung.
2. **Oberfläche: Englisch, Deutsch als Zweitsprache.** Englisch ist Vorgabe; alle Texte kommen aus
   einer Tabelle (`t('file.save')`). Deutsch wird eine zweite Datei, sobald die Texte stehen.
3. **Namenlose Dokumente: Temp-Ordner je Tab.** Jeder namenlose Tab bekommt eine eigene Datei in
   `%TEMP%\bltznxt-ide\`. Relative Medienpfade gehen dort erst nach dem Speichern. Spätere
   Einstellung „letzter Arbeitsordner“ bleibt möglich, ist aber keine Vorgabe.
4. **Paket: ZIP zuerst, Installer später.** Entpacken und starten wie beim Friendly-Fire-Release.
   Die Paketform ändert nichts an der IDE selbst.
5. **Kodierung: Windows-1252, außer die Datei ist gültiges UTF-8.** Beim Öffnen wird erkannt;
   gespeichert wird in derselben Kodierung, Zeilenenden bleiben wie vorgefunden. Eine unveränderte
   Datei bleibt byte-gleich (Test in P1).

### Entschieden 2026-11-28 (IDE-Update)

6. **Projekte sind optional.** BLTZNXT baut nicht auf Projekten auf; Standard ist „einfach
   loslegen“, zur Not mit temporären Dateien. Echte Projekte legt man über *Datei › Neues Projekt*
   an. Ohne Projekt gibt es kein Steam, und um ein eigenes Icon kümmert man sich selbst.
7. **`blitzcc` bekommt nur Schalter**, liest die Projektdatei nicht. Die IDE übersetzt das Projekt
   in Schalter; wer ohne IDE baut, gibt sie selbst an. Das Format lebt so nur an einer Stelle.
8. **Endung `.bltzprj`** — nach dem Muster von BLTZNXT, ohne Vokale.
9. **Steam nur im Projekt und als eigenes Update** nach dem Plugin-System (P10), nicht im IDE-Update.
10. **Arbeit am IDE-Update auf dem Zweig `ide-update`.** Auf `main` liegt das unveröffentlichte
    Network-Update; zusammengeführt wird nach Network- und Debugger-Release. Netzwerk-Funde aus dem
    laufenden Netchat-Test gehen vor.

## 5. Regeln für die Arbeit daran

- **Kein Feature im Kern.** Wenn etwas nicht als Erweiterung geht, fehlt ein Erweiterungspunkt.
- **Daten vor Code** bei Menüs, Kürzeln, Themes, Einstellungen, Texten.
- **Jede Phase gegen das Original geprüft**, nicht gegen die eigene Erinnerung: Quelle
  `blitzide/*.cpp` oder die Original-IDE selbst laufen lassen.
- Der Compiler bleibt eine Kommandozeile; kein IDE-Feature darf Compiler-Interna voraussetzen.
- Dieser Plan wird beim Arbeiten nachgeführt (Abschnitt 3 abhaken, neue Fragen in Abschnitt 4).
