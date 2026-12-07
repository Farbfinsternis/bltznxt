# BLTZNXT — Plugin-System (Konzept)

Stand: 2026-12-04 · **Konzept, Entscheidungen getroffen** (Fragenkatalog am Ende, alle
Empfehlungen vom Nutzer übernommen 2026-12-02). **PL1 bis PL5 fertig 2026-12-02, PL6 fertig
2026-12-04, PL7 technisch fertig 2026-12-04: ABI 1 eingefroren, PL8 fertig 2026-12-04:
Plugin-Code läuft erst im Programm, PL9 fertig 2026-12-05: Plugins aus einem Projekt nur nach
Freigabe** (Abschnitte „Stand PL9“ bis „Stand PL1“). Offen: das Release 0.9.0 „PLUGINS“ selbst
(Veröffentlichen).

## Stand PL9 (2026-12-05) — Plugins aus einem Projekt nur nach Freigabe

Anlass: Gefahrenanalyse des Nutzers am 05.12. Ein Plugin ist nativer Code mit allen Rechten des
Benutzers; einsperren lässt er sich nicht (Frame-Hook, Fensterhandle und Steam-Overlay brauchen
ihn im Prozess). Ein `.bb` kann mit `ExecFile` ohnehin beliebige Programme starten — aber das
steht lesbar im Quelltext. Nach PL8 blieb als eigentlicher Weg: ein fremdes Projekt (ZIP) bringt
`plugins/` mit, der Nutzer drückt F5, eine DLL läuft, die niemand angesehen hat. Dazu: ein
Projekt-Plugin verdeckte still ein installiertes gleichen Namens, und die Zusatzdateien
(`ship_files`, z. B. `steam_api64.dll`) waren durch keinen Hash gedeckt.

- **Freigabe** (`src/compiler/plugin_trust.h`): ein Plugin aus `plugins/` neben der Quelldatei
  benutzt blitzcc nur, wenn sein **Fingerabdruck** in der Liste des Nutzers steht
  (`%APPDATA%\BLTZNXT\trusted_plugins.json`, unter Linux `$XDG_CONFIG_HOME/bltznxt/` bzw.
  `~/.config/bltznxt/`; `BLTZNXT_TRUST_FILE` ersetzt den Ort für Tests und Paketprüfung).
  Fingerabdruck = SHA-256 über die Hashes der Bibliothek dieses Systems und aller `ship_files`,
  also genau der Dateien, die neben das Programm kommen und dort laufen. Unabhängig vom Ort:
  ein verschobenes Projekt bleibt freigegeben, ein neu gebautes oder ausgetauschtes nicht.
- **Ohne Freigabe** ist der erste Aufruf eines Befehls ein Fehler (eine Meldung je Plugin, mit
  Ordner und dem Befehl zum Freigeben), das Plugin wird nicht kopiert. Seine Befehle bleiben
  bekannt (IDE vervollständigt), Konstanten wirken weiter (nur Werte), ein Programm, das es
  nicht benutzt, merkt nichts. Nach dem Emitter prüft blitzcc noch einmal alle benutzten Plugins.
- **Freigeben:** `blitzcc -trust-plugin <ordner>` (liest nur die Beschreibung, zeigt die Hashes,
  lädt nichts), `-untrust-plugin` nimmt es zurück. `-plugin-check --write` gibt das Plugin frei,
  das es beschreibt — der Autor hat den Code dabei ohnehin ausgeführt; so laufen eigene Plugins
  und die Vorlage ohne Zusatzschritt. Plugins im `plugins/`-Ordner von BLTZNXT gelten als
  freigegeben. Liegt die Quelldatei im Ordner von BLTZNXT selbst, ist ihr `plugins/` der globale.
- **IDE:** meldet blitzcc „not trusted“, zeigt die IDE statt Fehlerdialog und Marker einen Dialog
  mit Name, Version, Ordner, Fingerabdruck und Warnung; Vorgabe ist **Abbrechen**. Mit
  „Plugin erlauben“ ruft sie `-trust-plugin` und startet denselben Bauauftrag neu.
  `-plugin-list` liefert dazu `local`, `trusted`, `fingerprint`.
- **Zusatzdateien:** die Beschreibungsdatei hält unter `"files"` den SHA-256 jeder vorhandenen
  `ship_files`-Datei; passt einer nicht oder fehlt er, wird das Plugin übergangen wie bei der
  Bibliothek. `ship_files` dürfen nicht mit `SDL3`/`libSDL3` beginnen (Lader, gilt für
  `-plugin-check`, Beschreibung und Laufzeit), und beim Kopieren darf keine Datei das Programm,
  die SDL oder die Datei eines anderen benutzten Plugins ersetzen.
- **Überdecken:** bringt das Projekt ein Plugin mit, das auch installiert ist, gilt das des
  Projekts (wie bisher), aber mit Warnung, die beide Ordner nennt.
- **Sichtbar:** blitzcc nennt die benutzten Plugins — „Using plugins: bltzsteam 0.3.0
  (installed), foo 1.0 (from the project)“ auf der Konsole (ohne `-q`) und als Fortschrittszeile
  im IDE-Protokoll.
- Paketprüfungen (`package_release.py`, `package_linux.sh --verify`) schreiben ihre Freigaben in
  eine eigene Datei im Arbeitsordner.

Bewusst nicht: Sandbox/eigener Prozess (ABI 1 bräuchte einen Umbau und hätte trotzdem Lücken),
Pflicht-Signaturen (für Hobby-Autoren kaum machbar, beweisen nur die Herkunft), Prüfen der
Importtabelle auf „verdächtige“ Funktionen (trivial zu umgehen, trifft echte Plugins). Später
denkbar: Hash-Prüfung der Plugins zur Laufzeit (in die EXE geschrieben), Hinweis auf die
Windows-Kennzeichnung „aus dem Internet“ (Mark of the Web) im Freigabedialog.

## Stand PL8 (2026-12-04) — Plugin-Code läuft erst im Programm

Anlass (Nutzer, 04.12.): Plugins öffnen eine Tür für bösartigen Code. Bis PL7 lud `blitzcc` jede
Plugin-Bibliothek in `plugins/` zum Beschreiben — beim Übersetzen, bei `+k`/`-k` und bei
`-plugin-list`. Die IDE ruft `+k` beim Start und `-plugin-list` bei jedem Wechsel der aktiven
Datei. Ein Plugin-Ordner neben einer heruntergeladenen `.bb`-Datei hätte also Code ausgeführt,
sobald man die Datei nur **öffnet**. Das ist mit PL8 vorbei.

- **Beschreibungsdatei** `plugins/<name>/<name>.bltzplug` (JSON, `src/compiler/plugin_manifest.h`):
  Name, Version, Präfix, ABI, Befehle (Name, Rückgabe, Parameter samt Vorgaben, Hilfe),
  Konstanten, Hooks, `ship_files` und unter `libraries` der SHA-256 jeder Bibliothek, aus der
  sie entstand (`src/compiler/sha256.h`, eigene Umsetzung von FIPS 180-4).
- **Nur `blitzcc -plugin-check --write <ordner>` schreibt sie** und lädt dazu die Bibliothek —
  einmal, beim Autor. Übersetzen, `+k`, `-k` und `-plugin-list` lesen nur noch die Datei; die
  Host-Tabelle für `BLTZ_DESCRIBE` steht jetzt in `plugin_check.h`, `plugins.h` lädt nichts mehr.
- **Hash zuerst:** passt der SHA-256 nicht zur Bibliothek (neu gebaut, ausgetauscht), wird das
  Plugin mit Warnung übergangen, die sagt, wie es weitergeht. Fehlt die Datei, ebenso.
- **Inhalt wie aus der Bibliothek geprüft:** `readManifest` baut eine `bltz_plugin` im Speicher
  und gibt sie an `readPlugin` — Präfix, Namen, Typen, Parameter, `ship_files` ohne Pfade,
  ABI. JSON mit nlohmann ohne Ausnahmen, höchstens 4 MiB.
- **Eine lügende Datei** (Signatur anders als in der Bibliothek) fällt spätestens beim Start auf:
  die Laufzeit vergleicht die Signaturen der benutzten Befehle mit der echten Beschreibung
  („command … has changed“). Kein Absturz, kein falscher Aufruf.
- **Windows und Linux in einem Ordner:** `--write` behält den Hash der anderen Bibliothek, solange
  die Beschreibung gleich bleibt und die Bibliothek daliegt; sonst sagt es, welche nicht mehr gedeckt ist.
- `-plugin-check` ohne `--write` sagt zuletzt, ob die Datei aktuell ist (fehlt/veraltet = Warnung).
- Vorlage (`build.bat`, `build.sh`) und `samples/steam/build_plugin.sh` rufen `--write`; die IDE
  nimmt `.bltzplug` in ihren Plugin-Stempel auf (neue Datei = Befehlsliste neu holen).
- Doku: Abschnitt „The description file“ in `PLUGIN_AUTHORS.md` (samt Hinweis: ein Plugin ist ein
  Programm, nur aus vertrauenswürdiger Quelle installieren), README, Kommentare in
  `bltznxt_plugin.h` (nur Text, die ABI bleibt unverändert).

Prüfstand: `bltzmarker` (`-DMARKER`) schreibt beim Laden eine Zeile in die Datei aus `BLTZ_MARKER`
(Konstruktor, läuft vor jedem Einstieg). Übersetzen, `+k`, `-k` und `-plugin-list` dürfen sie
nicht anlegen; Programm und `-plugin-check` müssen (Gegenprobe). Dazu: Datei fehlt, Bibliothek
geändert, Inhalt verfälscht (Präfix), kaputtes JSON, lügende Signatur beim Start. `plug_window`
gilt unter `SDL_VIDEO_DRIVER=offscreen` als übersprungen (dort gibt es kein Fenster des Systems).
Ergebnis: Windows 54/54, Linux (WSL, offscreen) 54 bestanden + 1 übersprungen.

Nicht Teil von PL8: Signaturen der Plugins (Code Signing) und eine Liste vertrauenswürdiger
Plugins. Wer ein Programm mit Plugin startet, führt dessen Code aus — wie bei jeder Bibliothek.

## Stand PL7 (2026-12-04) — ABI 1 eingefroren

`BLTZ_PLUGIN_ABI` ist 1. Ab jetzt gelten die Regeln oben: was in `bltznxt_plugin.h` steht, ändert
sich nicht mehr; Neues kommt als Feld am Ende einer Struktur oder als neuer Teil.

Vor dem Einfrieren durchgesehen und geändert:

| Punkt | Änderung |
|---|---|
| `bltz.window` (Punkt 5 aus PL5) | `native(&system, &display)` liefert zusätzlich die Verbindung: `HINSTANCE` (win32), `Display *` (x11), `wl_display *` (wayland). Ohne sie kann ein Plugin unter Linux mit dem Fenster kaum etwas anfangen (Wayland braucht den `wl_display` für alles, X11 für jede Abfrage); nachträglich wäre das ein `bltz.window` 2 gewesen. Unbekannter Systemname = kein Fenster, damit später „cocoa“ dazukommen kann. |
| `help` eines Befehls | im Header als Beschreibung festgelegt („was der Befehl tut“), nicht als Signatur; die IDE zeigt die Parameter selbst. `bltzsteam` (0.3.0) hatte die Signatur doppelt, jetzt Beschreibungen. |
| ABI 0 | wird abgelehnt: „built for plugin ABI 0, this BLTZNXT has ABI 1 (preview plugins must be rebuilt)“. ABI 0 war nie veröffentlicht. |
| Struktur ohne Konstanten | lädt weiter (Regel 3), keine Sonderbehandlung nötig |
| `bltz.core`, `bltz.bank`, `bltz.handle`, Hooks, `bltz_plugin` | unverändert; nichts gefunden, was später einen neuen Teil erzwingen würde. Ein Plugin, das seinen eigenen Ordner sucht, nimmt `GetModuleHandleEx`/`dladdr`; braucht es mehr, kommt ein neuer Teil. |

**Release-Paket:** `scripts/package_release.py` und `scripts/package_linux.sh` legen
`sdk/plugin_template/`, `PLUGIN_AUTHORS.md` und einen leeren `plugins/` (mit README.txt) ins Paket;
der Header liegt mit den anderen unter `src/compiler/`, wo die Vorlage ihn über
`sdk/plugin_template/../..` findet. Beide `--verify` bauen die Vorlage im Paket, prüfen sie mit
`-plugin-check` und lassen `test.bb` laufen. Paket-READMEs mit Abschnitt „Plugins“.

**Doku öffentlich:** README (Abschnitt „Plugins“, CLI, Aufbau), KNOWN_ISSUES (Userlibs: Ersatz ist
da), `PLUGIN_AUTHORS.md` ohne Vorschau-Hinweis, mit Tabelle zu `bltz.window`.

**Prüfstand:** Plugin-Testreihe Windows 45/45, Linux (WSL) 46/46; neu: ABI 0 wird abgelehnt,
`bltz.window` liefert mit Fenster auch das Display (unter WSLg ebenfalls) und ohne Fenster keines.
IDE-Unit-Test der Plugin-Liste grün. `bltzsteam` 0.3.0 neu gebaut, `-plugin-check` OK, beide
Steam-Beispiele übersetzen (nicht gestartet). Windows-Paket als Ordner gebaut (aus WSL, ohne ZIP):
die Vorlage baut darin mit dem mitgelieferten gcc bei PATH = nur System32, besteht
`-plugin-check`, `test.bb` läuft; ein Plugin im `plugins/` des Pakets wird von einem Programm in
einem fremden Ordner gefunden und neben die EXE kopiert. Das Linux-Paket selbst ist nicht gebaut
(die Vorlage läuft unter Linux in der Testreihe).

**Nachgezogen beim Release 0.9.0:** Die IDE fragte `-plugin-list` ohne Quelldatei ab und kannte
deshalb nur die Plugins von BLTZNXT, nicht die in `plugins/` neben dem Programm (der empfohlene
Ort, auch der der Vorlage). Jetzt holt sie die Liste zum Ordner der aktiven Datei, neu beim
Wechsel des Ordners und beim Speichern; Befehle, die `+k` nicht kennt, ergänzt `mergePlugins` in
derselben Form. Geprüft mit Unit-Test und gegen den echten Compiler (Vorlage: 5 Befehle, 2
Konstanten mit Quelle, keine ohne); in der laufenden IDE nicht angesehen.

**Nicht geprüft und bleibt offen:** ein mit MSVC gebautes Plugin (kein MSVC auf dem Rechner),
macOS, Linux mit echtem Steam-Client. Kein `bltz.entity`/`bltz.mesh` (später als neuer Teil).

**Für das Release offen (Nutzer):** Versionsnummer und Name (Entscheidung 5: eigenes „Plugin
Update“), Themen-Logo, README-Bild und Website-Akzent, Paket-README-Titel, DEVLOG, Notes, Tag,
GitHub-Release.

## Stand PL6 (2026-12-04) — Konstanten, Prüfwerkzeug, Vorlage, Autoren-Doku

Die Änderungsliste aus PL5 ist eingearbeitet:

| Punkt | Umsetzung |
|---|---|
| 1 Konstanten | `bltz_constant { size, name, type, int_value, float_value, string_value }`, am Ende von `bltz_plugin` drei neue Felder (`constant_size`, `constant_count`, `constants`). Ein altes Plugin (Struktur endet vorher) lädt ohne Konstanten. Der Lader prüft Bezeichner, Präfix, Typ `%` `#` `$`, Doppelte und Namen, die zugleich Befehl sind. blitzcc fügt eine benutzte Konstante als `Const` vorn ins Programm ein; **eine eigene Deklaration geht vor** (Const, Global, Local, Dim, Parameter), damit eine später hinzugefügte Konstante kein Programm bricht. Konstanten markieren das Plugin nicht als benutzt: ein Programm, das nur Konstanten nimmt, braucht das Plugin zur Laufzeit nicht. Strings werden nach Windows-1252 gewandelt, Fremdes wird `?`. Zusammenstöße (mit eingebautem Befehl, Plugin-Befehl, Konstante eines anderen Plugins) sind erst ein Fehler, wenn das Programm den Namen benutzt. `bltzsteam` 0.2.0 liefert `SteamEventOverlay` … `SteamEventAchievement`, die Beispiele nutzen sie. |
| 2 Dienst per Befehl starten | als Muster in `PLUGIN_AUTHORS.md` („A service with settings starts in a command of its own“), keine ABI-Änderung |
| 3 fehlende Abhängigkeit | blitzcc liest Importtabelle (PE) bzw. `DT_NEEDED` (ELF) selbst aus der Datei, ohne zu laden (`plugin_deps.h`). Die Ladewarnung unter Windows nennt die fehlende DLL, bei einer MinGW-Laufzeit mit dem Rat `-static`. `-plugin-check` prüft rekursiv: fehlt, liegt im Ordner aber nicht in `ship_files`, unter Linux ohne `rpath $ORIGIN` nicht neben sich auffindbar. |
| 4 Bibliothek direkt in `plugins/` | Warnung „… is not loaded - put it into plugins/<name>/“ |
| 5 `bltz.window` | unverändert, Prüfung vor ABI 1 bleibt offen (PL7) |
| 6 Strings | unverändert (Entscheidung 3) |

**Neu für Autoren:**

- `blitzcc -plugin-check <ordner|bibliothek>`: zeigt Version, Präfix, ABI, Befehle mit Kurzhilfe,
  Konstanten, Hooks, `ship_files`, Abhängigkeiten. Fehler: Name eines eingebauten Befehls,
  Schlüsselwort, fehlende `ship_files`-Datei, Abhängigkeiten wie oben. Warnungen: fehlende
  Kurzhilfe, Präfix, mit dem eingebaute Befehle beginnen, Zeichen außerhalb 1252, Ordnername.
  Rückgabe 1 bei Fehlern.
- `blitzcc -plugin-list [quelle.bb]`: alle gefundenen Plugins als JSON (Befehle mit Hilfe und
  Zusammenstoß, Konstanten mit Wert, Warnungen).
- `sdk/plugin_template/`: `myplugin.c` (Präfix `MyPlug`; Befehle, Handles, zwei Konstanten,
  `unload`), `build.bat` (mitgelieferter MinGW, `-static`) und `build.sh` (gcc/Git Bash), beide
  rufen danach `-plugin-check` auf; `test.bb`. zlib-Lizenz.
- `PLUGIN_AUTHORS.md` (englisch): Schnellstart, Regeln, Beschreibung, Befehle, Konstanten,
  Strings, Host-Schnittstellen, Lebenszyklus, Fundorte, Abhängigkeiten, Prüfen, Kompatibilität,
  Lizenz.
- **IDE:** liest `-plugin-list`. Plugin-Befehle zeigen ihre Kurzhilfe in Vervollständigung und
  Parameterhilfe (mit Plugin-Name); Plugin-Konstanten werden gefärbt und vervollständigt (nicht,
  wenn das Programm den Namen selbst deklariert). Eine F1-Hilfe gibt es in der IDE noch gar nicht
  (IDE-P4); dort gehört der Hilfetext später zusätzlich hin.
- Unverändert ausgeschlossen: `bltz.entity` / `bltz.mesh` (kein Zugriff auf 3D-Objekte vor ABI 1).

**Prüfstand:** Plugin-Testreihe Windows 44/44, Linux (WSL Ubuntu 24.04) 45/45 (dort zusätzlich
`check_needs_rpath`). Neue Fälle: Konstanten aller Typen samt Grenzwerten und Umlauten,
eigene Deklaration geht vor, Programm nur mit Konstanten braucht kein Plugin, altes
Struktur-Layout, Konstante ohne Präfix, Zwillings-Konstante zweier Plugins, `-plugin-check` gut
und mit fehlender / nicht ausgelieferter Abhängigkeit, Ladewarnung nennt die fehlende DLL,
Bibliothek direkt in `plugins/`, Vorlage bauen und laufen lassen, `-plugin-list`. Erzeugtes C++
aller 287 `tests/test_*.bb` byte-gleich mit dem Stand vor PL6. IDE-Unit-Tests 225/225; in der
laufenden IDE nicht angesehen.

**Für PL7 offen:** Release-Paket muss `sdk/`, `PLUGIN_AUTHORS.md` und `bltznxt_plugin.h` an einem
Ort enthalten, den die Vorlage findet (`scripts/package_release.py`); heute sucht `build.bat`
den Header unter `src/compiler/`. `bltz.window` ansehen. Ein mit MSVC gebautes Plugin ist weiter
ungeprüft.

## Stand PL5 (2026-12-02) — Steam-Versuch

*(Seit dem Steam-Update liegt der Quelltext in `sdk/steam/` und benutzt nur noch die C-Schnittstelle des
SDK, siehe [STEAM.md](STEAM.md). Dieser Abschnitt beschreibt den Versuch.)*

Ein echtes Plugin gegen einen echten Dienst: `samples/steam/` mit dem Plugin `bltzsteam`
(C++, Steamworks SDK 1.65, Valves Test-App 480 „Spacewar“), gebaut mit `build_plugin.sh`. Das
SDK liegt nicht im Repo, Valve erlaubt das Weitergeben nicht; das Skript sucht es über
`STEAMWORKS_SDK`. 18 Befehle: `SteamInit%(appid%=0)`, `SteamInitError$()`, Nutzer, Sprache,
Overlay, Errungenschaften lesen/setzen/zurücknehmen/speichern und die Ereignis-Abfrage
`SteamNextEvent%()` / `SteamEventValue%()` / `SteamEventText$()`.

| Prüfpunkt | Ergebnis |
|---|---|
| Init mit laufendem Steam (Windows) | läuft; App-ID per Umgebungsvariable `SteamAppId`, keine `steam_appid.txt` nötig |
| Init ohne Steam (Linux/WSL, kein Client) | scheitert sauber, Grund in `SteamInitError$()`, Programm endet mit 0 (Regel 6) |
| Rückrufe pro Bild | Steams Rückrufe kommen über den `frame`-Hook in `Delay` und in `Flip` an (manuelle Abholung, reine C-Schleife) |
| Errungenschaft setzen | `ACH_WIN_ONE_GAME` freigeschaltet, gespeichert (Ereignisse 4 und 3), zurückgenommen, gespeichert, in neuem Lauf 0 |
| Overlay | im BLTZNXT-Fenster (OpenGL 3.3 über SDL): `SteamOverlayEnabled() = 1`, Overlay nach 2 s per Befehl geöffnet, Ereignis 1 kommt an |
| fremde Bibliothek ausliefern | `steam_api64.dll` / `libsteam_api.so` über `ship_files` neben die EXE; das Plugin findet sie neben sich (`LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR` / `$ORIGIN`) |
| Plugin in C++ | `bltznxt_plugin.h` baut sauber in C++, `BLTZ_PLUGIN_ENTRY` bringt `extern "C"` mit |

**Änderungsliste für PL6** (was der Versuch über die Schnittstelle gelehrt hat):

1. **Konstanten fehlen.** Ereignisarten sind nackte Zahlen (`1` = Overlay …), das Beispiel
   muss sie selbst als `Const` anlegen. Vorschlag: `bltz_constant { size, name, type, value }` als
   neues Feld am **Ende** von `bltz_plugin` (wächst hinten, also verträglich), der Compiler kennt
   sie wie eingebaute Konstanten, mit Präfixregel.
2. **`load` kommt für Dienste mit Einstellungen zu früh.** Steam braucht die App-ID vor dem
   Start; das Programm kennt sie, der Hook nicht. Muster: Dienst in einem eigenen Befehl starten
   (`SteamInit`), `load` bleibt für Dienste ohne Einstellungen. Keine ABI-Änderung, aber in
   `PLUGIN_AUTHORS.md` beschreiben.
3. **Fehlende Abhängigkeit ist schwer zu finden.** Mit MinGW hing das Plugin an
   `libwinpthread-1.dll`; Meldung war nur „Das angegebene Modul wurde nicht gefunden“, ohne zu
   sagen, welches. Für PL6: `-plugin-check` listet die Abhängigkeiten und sagt, welche fehlt;
   `PLUGIN_AUTHORS.md`: mit `-static` linken.
4. **Bibliothek direkt in `plugins/`** statt in `plugins/<name>/` wird stumm übergangen. Für
   PL6: Warnung „lege sie in plugins/<name>/“.
5. **`bltz.window` hat noch keinen echten Nutzer.** Das Steam-Overlay hängt sich selbst in
   OpenGL ein und braucht das Fenster-Handle nicht; nötig ist nur `SteamInit` **vor**
   `Graphics`. Die Schnittstelle bleibt (Discord, Dateidialoge, Steam Input brauchen
   Handles), wird aber vor ABI 1 noch einmal angesehen.
6. Strings: Steam liefert UTF-8 (Nutzernamen); Zeichen außerhalb von Windows-1252 gehen im
   Programm verloren (Entscheidung 3, bekannt). Mit einem echten nicht-lateinischen Namen nicht
   geprüft.

**Aus dem Versuch, ohne Folgen für die ABI:** `SteamAPI_ManualDispatch_Init` gehört *hinter*
`SteamAPI_Init` (unter Windows scheiterte die falsche Reihenfolge stumm, Linux meldete sie). Seit
SDK 1.61 synchronisiert Steam die eigene Statistik vor dem Spielstart, das Ereignis „Statistik
empfangen“ kommt dafür nicht mehr. Beim allerersten Freischalten blieb die Errungenschaft nach dem
Zurücknehmen einmal stehen; nicht wiederholbar, ein zweiter Lauf nahm sie sauber zurück.

**Nicht geprüft:** Linux mit echtem Steam-Client, macOS, ein mit MSVC gebautes Plugin, Steam Input,
`SteamAPI_RestartAppIfNecessary` (gehört zum Veröffentlichen, also zum Steam-Update). Ob
`bltzsteam` das spätere Steam-Plugin wird oder Prüfstein bleibt, entscheidet das Steam-Konzept.

## Stand PL4 (2026-12-02)

- **Hook `frame`**: `bb_system.h` hat einen Takt-Zeiger (`bb_plugin_frame_hook_`), den
  `bb_plugin_start_()` nur setzt, wenn ein benutztes Plugin den Hook hat. Er taktet in `Flip`,
  `VWait`, `Delay` (je Schritt von höchstens 100 ms), `WaitTimer`, `WaitKey` (mit Fenster und in
  der Windows-Konsole alle 20 ms), `WaitMouse` (mit Takt in Schritten von 20 ms statt endlos
  schlafend) und `WaitJoy`. Ohne Plugin-Takt bleibt alles wie vorher. Nach `unload` taktet nichts
  mehr.
- **Nicht getaktet**: `WaitKey` ohne Fenster unter Linux (blockierendes `read()` vom Terminal) und
  `Input`. Ein Dienst, der dort Rückrufe braucht, holt sie beim nächsten eigenen Befehl.
- **`bltz.window` 1**: `native(&system)` liefert das Fenster: `HWND` („win32“), die Fensternummer
  („x11“) oder die `wl_surface` („wayland“), ohne Fenster `NULL` und „“. Jedes Mal neu fragen,
  das Fenster wechselt mit `Graphics`/`EndGraphics`. Umgesetzt in `bb_sdl.h`
  (`bb_window_native_`), damit `bb_plugin.h` nicht an SDL hängt.
- **Ausliefern**: `ship_files` landen neben der EXE; fehlt eine, scheitert das Bauen mit
  „plugin "x": cannot copy … next to the program“. Ein Programm, mit `-o` in einen anderen Ordner
  gebaut und von woanders gestartet, findet sein Plugin.
- Meldungen bei fehlendem Plugin gab es schon seit PL1/PL2.

Geprüft: `run_plugin_tests.sh` 32/32 unter Windows und Linux (WSLg), neu: Takt in `Delay` und
`WaitTimer`, Takt in `Flip` mit echtem Fenster, `bltz.window` vor, mit und nach dem Fenster,
`ship_files` neben der EXE, `-o` in anderen Ordner, fehlende Zusatzdatei.

## Stand PL3 (2026-12-02)

Neue Teile der Schnittstelle in [bltznxt_plugin.h](src/compiler/bltznxt_plugin.h), umgesetzt in
[bb_plugin.h](src/compiler/bb_plugin.h) (im Beschreibungsmodus von `blitzcc` als wirkungslose
Platzhalter, damit ein Plugin sich dort nicht anders entscheidet als im Programm):

- **`bltz.bank` 1**: `access` (Zeiger und Länge, gültig bis zum Ende des Befehls; leere Bank gibt
  einen gültigen Zeiger und 0; ungültiger Handle: `NULL` und „Bank does not exist“), `create`
  (neue Bank, gehört dem Programm wie eine aus `CreateBank`).
- **`bltz.handle` 1**: `create`, `get`, `release`, `find`. Die Laufzeit vergibt die Nummern (eine
  Folge für alle Plugins, nie 0) und prüft sie: unbekannt oder freigegeben → „TestObj does not
  exist“, andere Art → „TestObj does not exist (the handle is a TestOther)“. `find` prüft ohne
  Fehler (für Befehle, die 0 annehmen oder einen Handle testen wollen). Die Objekte selbst gehören
  dem Plugin; `release` gibt sie zum Freigeben zurück, beim Programmende räumt das Plugin in
  `unload` auf.
- Strings, Fehler und Log gab es schon seit PL1.

Geprüft: `run_plugin_tests.sh` 28/28 unter Windows und Linux, neu: Bank lesen, beschreiben, leer,
vom Plugin angelegt; zwei Objekte, freigeben, `find`, Zählung im Plugin; ungültige Bank,
unbekannter Handle, falsche Art, doppelt freigegeben — jeweils Laufzeitfehler mit `unload`.

## Stand PL2 (2026-12-02)

Der Compiler kennt Plugins. Neu bzw. geändert:

| Datei | Inhalt |
|---|---|
| [src/compiler/plugins.h](src/compiler/plugins.h) | Plugin-Liste von `blitzcc`: Suche, Beschreiben (`BLTZ_DESCRIBE`), Zusammenstöße, benutzte Plugins |
| [src/compiler/plugin_loader_os.h](src/compiler/plugin_loader_os.h) | Betriebssystem-Teil des Laders, abgetrennt: `windows.h` darf in `blitzcc` nicht vor `parser.h` stehen (winnt.h kennt ein `TokenType`) |
| `semant.h` | Typ- und Anzahlprüfung der Plugin-Befehle wie bei eingebauten; Zusammenstoß wird beim Aufruf gemeldet |
| `emitter.h` | Plätze `__bb_plug_N` vor `main()`, `bb_plugin_start_()` nach `bbInit`, Aufrufe mit Umwandlung der Argumente; ohne Plugin-Aufruf wird nichts davon ausgegeben |
| `blitzcc.cpp` | Suche (`plugins/` neben der Quelle, dann `plugins/` von BLTZNXT bzw. unter `BLITZPATH`), Prüfung eigener Funktionen, `-k`/`+k`, Kopieren der benutzten Plugins samt `ship_files` neben die EXE, `BB_VERSION` |
| `ide/electron/services/toolchain.js` | Cache der Befehlsliste hängt auch am Stand der Plugins |

Geprüft: erzeugtes C++ aller 287 `tests/test_*.bb` Zeichen für Zeichen gleich wie vor PL2;
`run_plugin_tests.sh` 23/23 unter Windows und Linux (die 12 Lader-Fälle aus PL1 und 11 über den
Compiler: Programm mit Plugin-Befehlen in Ausdruck, Anweisung und Funktion, Fehler aus dem Plugin,
Plugin neben der EXE, falsche Parameterzahl, eigene Funktion mit Plugin-Namen, EXE ohne Plugin,
kaputtes Plugin im Ordner, Zusammenstoß zweier Plugins, Zusammenstoß mit eingebautem Befehl,
Zusammenstoß ohne Benutzung, `+k`/`-k`).

Festgelegt beim Bauen:

- Ein **kaputtes Plugin** verhindert keine Übersetzung: `warning: plugin "x" ignored: …` auf
  stderr, das Programm übersetzt (es kann die Befehle dann nur nicht benutzen). `-k`/`+k` geben
  keine Warnungen aus, weil die Blitz3D-IDE stdout und stderr aus einer Leitung liest.
- Ein **Zusammenstoß** (zwei Plugins, Plugin und eingebauter Befehl) ist erst ein Fehler, wenn das
  Programm den Befehl benutzt: ein installiertes Plugin soll kein Programm brechen, das es nicht
  verwendet. Eine **eigene Funktion** mit dem Namen eines Plugin-Befehls ist immer ein Fehler
  (Entscheidung 2).
- Der Ordner `plugins/` von BLTZNXT wird nie relativ zum Arbeitsverzeichnis gesucht.
- Nebenbei behoben: `copy_file` mit `overwrite_existing` scheitert unter MinGW an einer
  vorhandenen Datei („File exists“); die SDL-Kopie hat das still verschluckt, sodass beim
  Neubau in denselben Ordner die alte SDL liegen blieb. Jetzt erst löschen, dann kopieren.
- Noch nicht: F1-Hilfe aus dem `help`-Text der Plugins in der IDE (kommt mit PL6), der
  `frame`-Hook (PL4).

## Stand PL1 (2026-12-02)

| Datei | Inhalt |
|---|---|
| [src/compiler/bltznxt_plugin.h](src/compiler/bltznxt_plugin.h) | Schnittstelle ABI 0 (zlib), Teil `bltz.core` 1 |
| [src/compiler/plugin_loader.h](src/compiler/plugin_loader.h) | Lader und Prüfung ohne Laufzeit-Abhängigkeit, für Programm und später `blitzcc` (PL2) |
| [src/compiler/bb_plugin.h](src/compiler/bb_plugin.h) | Laufzeit: Anmelden (`bb_plugin_slot_`), Start, Aufruf, `bltz.core` 1, UTF-8 ↔ 1252, `unload` per `atexit` |
| [tests/plugins/](tests/plugins/) | Test-Plugin `bltztest` (reines C) mit kaputten Varianten, Prüfstand `harness.cpp`, `run_plugin_tests.sh` (in `tests/run_tests.sh` eingebunden) |

12/12 Fälle unter Windows (MinGW) und Linux (WSL, GCC): Typen hin und zurück, Vorgaben, Umlaute
(UTF-8 im Plugin, 1252 im Programm, `€` ↔ 0x80), Fehler aus dem Plugin mit `unload`, fehlendes
Plugin, fehlender und geänderter Befehl, falsches Präfix, zu neue ABI, Plugin lehnt ab, falscher
Name, Bibliothek ohne Einstieg, Ordner mit Umlaut, `BLTZNXT_PLUGIN_DIR`.

Festgelegt beim Bauen:

- Bibliotheken heißen `<name>.dll` / `<name>.so` / `<name>.dylib`, ohne `lib`-Vorsilbe.
- Gesucht wird nur im Ordner des Programms (kein Arbeitsverzeichnis, kein PATH: kein
  DLL-Unterschieben). `BLTZNXT_PLUGIN_DIR` ersetzt den Ordner, für Tests und für `blitzcc` beim
  Ausführen ohne `-o`. Abhängigkeiten eines Plugins werden unter Windows in dessen Ordner gesucht
  (`LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR`), unter Linux über den rpath des Plugins (`$ORIGIN`).
- `core->error` kehrt zurück; der Host meldet den Fehler, nachdem der Befehl zurückgekehrt ist.
  So kann das Plugin aufräumen, und der Debugger kann später dort anhalten.
- `core->log` geht denselben Weg wie `DebugLog`.
- Bibliotheken werden nie entladen; `unload` läuft beim Programmende, auch nach einem
  Laufzeitfehler.
- Für PL2 offen gewesen, dort erledigt: `BB_VERSION` setzen, `bb_plugin.h` nur bei Bedarf
  einbinden.
- Noch nicht geprüft: Plugin mit MSVC gebaut (kein MSVC auf dem Rechner).

## Entscheidungen (vom Nutzer übernommen 2026-12-02)

| # | Entscheidung |
|---|---|
| 1 | Plugins werden **automatisch** in `plugins/` gefunden; in die EXE kommt nur, was das Programm benutzt |
| 2 | **Pflicht-Präfix** je Plugin; BLTZNXT legt keine eingebauten Befehle mit vergebenem Präfix an |
| 3 | Strings an der Grenze in **UTF-8**; der Host wandelt aus und nach Windows-1252 |
| 4 | **Nur fertige Bibliotheken** (`.dll`/`.so`), keine Quelltext-Plugins für ABI 1 |
| 5 | **Eigenes „Plugin Update“ mit ABI 1**, sobald der Steam-Versuch (PL5) bestanden ist; Reihenfolge Plugins → Debugger → Debugger in der IDE → Steam |
| 6 | **Keine Grafik** im ersten Schritt; kommt als späterer Teil nach Materialien/Shadern |
| 7 | `bltznxt_plugin.h` und Vorlage unter **zlib** |
| 8 | Name nach außen **„Plugins“**, Ordner `plugins/`; `userlibs/` bleibt nur für die `.decls`-Meldung |

Das Plugin-System ersetzt die Userlibs von Blitz3D (`userlibs/*.decls`), die BLTZNXT bewusst nicht
nachbaut ([VISION.md](VISION.md), Abschnitt „Userlibs“; [KNOWN_ISSUES.md](KNOWN_ISSUES.md)). Es
ist die Grundlage für das Steam-Update ([ide/PLAN.md](ide/PLAN.md), P10) und später für weitere
Plattform-Dienste (EOS, Discord …), die nicht in den Kern gehören.

Der Nutzer hat am 2026-12-02 entschieden: **jetzt planen und bauen.** Es ist ein dickes Brett,
und es muss gut geplant sein, weil man es nicht ständig umstoßen und dabei bestehende Plugins
brechen darf. Dieses Papier ist deshalb zuerst eine Festlegung von **Regeln, die sich nie ändern**,
und erst danach ein Bauplan.

## Ziele

1. **Ein Plugin, das einmal läuft, läuft mit jeder späteren BLTZNXT-Version weiter**, ohne neu
   gebaut zu werden. Das ist das oberste Ziel; alles andere ordnet sich unter.
2. Ein BLTZNXT-Programm benutzt Plugin-Befehle **wie eingebaute Befehle**: gleiche Schreibweise,
   gleiche Typkürzel, optionale Parameter, Fehlermeldungen im selben Stil, Färbung und F1-Hilfe in
   der IDE.
3. **Windows und Linux** von Anfang an, macOS über denselben Lader, sobald es macOS gibt.
4. **Jede Sprache mit C-Schnittstelle** kann Plugins bauen (C, C++, Rust, Zig, FreePascal …), mit
   jedem Compiler (MinGW, MSVC, Clang, GCC). Auch Plugins ohne offenen Quelltext sind möglich.
5. **Fehler werden erkannt, statt abzustürzen**: veraltetes Plugin, fehlendes Plugin, falscher
   Handle, Bank zu klein — immer mit einer klaren Meldung.
6. Das Programm **läuft weiter ohne den Dienst dahinter**, wenn das Plugin das will (Steam nicht
   gestartet → Befehle melden „nicht verfügbar“, das Spiel startet trotzdem).

Nicht Ziel:

- `.decls` und alte Userlib-DLLs. Die bleiben draußen (32-Bit, `_stdcall`, rohe Zeiger).
- Zugriff auf Blitz-`Type`-Objekte oder Zeiger in den Speicher des Programms.
- Grafik im ersten Schritt. Kommt als eigener Schnittstellen-Teil, wenn Materialien und Shader
  feststehen (siehe „Versionierte Teile“).
- Plugins in BLTZNXT-Code selbst (Module aus `.bb`). Dafür gibt es `Include`; ein Modulsystem wäre
  ein eigenes Thema.

## Ausgangslage im Code

Was das Konzept berücksichtigen muss:

| Punkt | Heute | Folge für Plugins |
|---|---|---|
| Übersetzung | `blitzcc` erzeugt C++ und ruft `g++` (MinGW mitgeliefert, unter Linux aus dem PATH) | Plugin-Aufrufe werden als C++ im erzeugten Code ausgegeben |
| Laufzeit | nur Header (`src/compiler/bb_*.h`), steckt in jedem Programm | der Plugin-Lader ist ebenfalls ein Header und kostet Programme ohne Plugins nichts |
| Befehlstabelle | `commands.h`, erzeugt von `scripts/gen_commands.py` aus den Runtime-Headern | Plugin-Befehle kommen **zusätzlich zur Übersetzungszeit** dazu; die erzeugte Tabelle bleibt unberührt |
| Programme unter Windows | `-static` gelinkt | ein Plugin hat **seine eigene C-Laufzeit und seinen eigenen Heap**: Speicher darf nie über die Grenze hinweg freigegeben werden |
| Strings | `bbString` = `std::string`, Inhalt Windows-1252 | über die Grenze geht kein `std::string`; Kodierung muss festgelegt werden (Frage 3) |
| Banks | Handle → `std::vector<uint8_t>`, Grenzen geprüft | ein Plugin bekommt Zeiger **und Länge**, nur für die Dauer des Aufrufs |
| Laufzeitfehler | `bb_RuntimeError`: Meldung auf stderr, Ende; Zeile kommt mit dem Debugger-Update | Plugin-Fehler laufen durch dieselbe Funktion |
| IDE | holt die Befehlsliste vom Compiler (`toolchain.symbols()`), keine Kopie | Plugin-Befehle erscheinen in der IDE automatisch, wenn der Compiler sie meldet |
| `userlibs/` | wird nur gelesen, um bei einem `.decls`-Befehl eine hilfreiche Meldung zu geben | bleibt so; Plugins bekommen einen eigenen Ordner |

## Die Regeln, die sich nie ändern

Diese Regeln sind der eigentliche Vertrag. Sie stehen in der Plugin-Doku für Autoren ganz oben
und werden ab ABI 1.0 nicht mehr angefasst.

1. **Reines C an der Grenze.** Keine C++-Klassen, keine Exceptions, keine `std::`-Typen. Eine
   Aufrufkonvention je Plattform (die Standard-Konvention von 64-Bit-Windows bzw. System V).
2. **Ein einziger exportierter Einstiegspunkt**: `bltz_plugin_entry`. Alles Weitere tauschen Host
   und Plugin über Tabellen aus, die sie sich gegenseitig geben.
3. **Jede Struktur beginnt mit ihrer Größe** (`uint32_t size`). Strukturen werden nur **hinten**
   erweitert. Wer eine kleinere Struktur bekommt, als er kennt, liest nur bis `size`; neue Felder
   haben eine Vorgabe, die dem alten Verhalten entspricht.
4. **Versionierte Teile statt einer großen Schnittstelle.** Ein Plugin fragt den Host nach Teilen
   mit Namen und Version (`"bltz.core", 1`). Ein veröffentlichter Teil wird nie verändert; eine
   Änderung ist ein neuer Teil mit höherer Version, der alte bleibt erhalten.
5. **Wer Speicher anlegt, gibt ihn frei.** Gibt das Plugin einen String zurück, kopiert der Host
   ihn sofort. Gibt der Host dem Plugin einen Zeiger, gilt er nur bis zum Ende des Aufrufs.
6. **Nur der Hauptthread** ruft Plugin-Befehle und Host-Funktionen. Ein Plugin darf eigene Threads
   haben, ruft den Host aber nur aus dem Hauptthread (Ereignisse sammelt es selbst und liefert sie
   beim nächsten Befehl oder Takt ab).
7. **Ein Plugin fragt, was es braucht, und bekommt eine klare Antwort.** Kennt der Host einen Teil
   nicht, bekommt das Plugin `NULL` und kann ohne ihn weitermachen oder sich mit einer Meldung
   abmelden. Ein Plugin, das eine neuere ABI verlangt als der Host bietet, wird mit Meldung
   abgelehnt — nie geladen und dann abgestürzt.

## Entwurf

### Einstieg und Selbstbeschreibung

```c
/* bltznxt_plugin.h, Auszug (Entwurf) */
typedef struct bltz_host   bltz_host;     /* vom Host, für das Plugin */
typedef struct bltz_plugin bltz_plugin;   /* vom Plugin, für den Host */

/* einziger Export */
BLTZ_EXPORT const bltz_plugin *bltz_plugin_entry(const bltz_host *host);

struct bltz_host {
  uint32_t size;
  uint32_t abi;                 /* ABI des Hosts, z. B. 1 */
  uint32_t mode;                /* BLTZ_DESCRIBE (Compiler, IDE) oder BLTZ_RUN (Programm) */
  const void *(*get_interface)(const char *name, uint32_t version);
};

struct bltz_plugin {
  uint32_t size;
  uint32_t abi;                 /* ABI, gegen die das Plugin gebaut ist */
  const char *name;             /* "steam" */
  const char *version;          /* "1.2.0", nur zur Anzeige */
  const char *prefix;           /* "Steam", siehe Namensregel */
  uint32_t command_count;
  const bltz_command *commands;
  const char *const *ship_files;/* Dateien, die neben die EXE müssen, z. B. "steam_api64.dll" */
  bltz_hooks hooks;             /* load, frame, unload; alle optional */
};
```

`bltz_plugin_entry` liefert nur die Beschreibung und tut sonst **nichts** — kein Netzwerk, keine
Dateien, keine Fenster. Der Compiler und die IDE rufen ihn im Modus `BLTZ_DESCRIBE` auf, um die
Befehle zu erfahren; erst im laufenden Programm (`BLTZ_RUN`) folgt der Hook `load`, in dem das
Plugin wirklich startet. So erfüllt das System die Forderung aus VISION.md: das Plugin meldet sich
selbst an, mit Versionskennung, statt in einer Textdatei daneben deklariert zu werden.

### Befehle

```c
typedef struct bltz_command {
  uint32_t size;
  const char *name;     /* "SteamAchievement" */
  const char *ret;      /* "%", "#", "$" oder "" — wie in commands.h */
  const char *params;   /* "name$,unlock%?=1" — wie in commands.h, plus Vorgaben */
  const char *help;     /* eine Zeile Kurzhilfe für die IDE */
  bltz_fn fn;
} bltz_command;

typedef void (*bltz_fn)(bltz_call *call);
```

Signaturen stehen im selben Format wie die eingebauten Befehle in `commands.h`. Damit
behandelt der semantische Pass einen Plugin-Befehl wie einen eingebauten, und die IDE zeigt ihn
genauso an.

**Alle Befehle haben dieselbe C-Signatur**: einen Zeiger auf einen Aufrufrahmen. Der Host legt
die Argumente hinein (schon in den verlangten Typ umgewandelt, Vorgaben eingesetzt), das Plugin
liest sie und legt das Ergebnis zurück. Begründung gegen „jede Funktion mit ihren echten
Parametern“:

- Kein Absturz durch falsch deklarierte Signaturen (der klassische Userlib-Fehler): der Host
  prüft Anzahl und Typ, bevor er aufruft.
- Neue Typen später (Vektor aus dem Vector-Update) ändern die Funktionssignatur nicht.
- Leicht aus jeder Sprache zu bedienen; der Debugger sieht jeden Plugin-Aufruf an einer Stelle.
- Kosten: ein indirekter Aufruf und ein kleines Feld auf dem Stack. Gegen die übrige Arbeit eines
  Befehls vernachlässigbar.

### Typen über die Grenze

| Blitz | Im Aufrufrahmen | Regel |
|---|---|---|
| `%` | `int32_t` | — |
| `#` | `float` | — |
| `$` | `const char *` + Länge | gültig bis zum Ende des Aufrufs; Kodierung: Frage 3. Rückgabe über `core->return_string(call, ptr, len)`, der Host kopiert |
| Bank | Handle als `%` | Plugin holt mit `bank->access(call, handle, &ptr, &size)` Zeiger und Länge; ungültiger Handle → Laufzeitfehler wie bei `PeekByte`. Zeiger gilt nur im Aufruf |
| eigene Objekte | Handle als `%` | über `handle->create(call, kind, ptr)` / `handle->get(call, kind, h)`: der Host vergibt die Nummern und prüft sie, mit Art (`"SteamLobby"`) für die Fehlermeldung |

Damit gilt die Fehlerregel des Projekts (ungültige Handles immer prüfen, Meldung auf stderr,
kein Dialog) auch für Plugins: ein ungültiger Handle wird wie im Blitz3D-Debug-Modus gemeldet, ohne dass jeder
Plugin-Autor das selbst bauen muss.

### Versionierte Teile (erste Ausgabe)

| Teil | Inhalt |
|---|---|
| `bltz.core` 1 | Argumente lesen, Ergebnis setzen, `error` (Laufzeitfehler, Programm endet), `log` (wie `DebugLog`), BLTZNXT-Version, Plattform |
| `bltz.bank` 1 | Zugriff auf Banks mit Länge |
| `bltz.handle` 1 | eigene Handles mit Art, Prüfung, Freigabe beim Programmende |
| `bltz.window` 1 | natives Fenster-Handle (HWND / X11 / Wayland) samt Display-Verbindung (seit PL7) — Steam-Overlay und ähnliche Dienste brauchen es |

Später, ohne die erste Ausgabe anzufassen: `bltz.vector` (Vector-Update), `bltz.material` und
`bltz.gl` (nach Materialien/Shadern), `bltz.audio`, `bltz.event` (falls sich zeigt, dass viele
Plugins dieselbe Ereignis-Schlange brauchen). Das löst den Widerspruch zu VISION.md, wo das
Plugin-System erst nach den eigenen Shadern kommen sollte: Grafik ist ein späterer Teil, nicht
Voraussetzung für den Kern.

### Lebenszyklus

| Hook | Wann | Wofür |
|---|---|---|
| `load` | Programmstart, vor der ersten Zeile, nur wenn das Programm das Plugin benutzt | Dienst starten (`SteamAPI_Init`); darf scheitern, ohne das Programm zu beenden |
| `frame` | in jedem `Flip`, dazu in `Delay`, `WaitKey`, `WaitTimer` und Ähnlichem | Rückrufe des Dienstes abholen (`SteamAPI_RunCallbacks`) |
| `unload` | bei `End`, Programmende, Schließen des Fensters, auch nach einem Laufzeitfehler | Dienst sauber beenden |

Blitz hat keine Funktionszeiger; Rückrufe ins Blitz-Programm gibt es deshalb nicht. Ein Plugin
sammelt Ereignisse und bietet eigene Abfragebefehle (`SteamNextEvent()`, `SteamEventType()` …), so
wie BLTZNXT es bei `RecvNetMsg` macht.

### Namensregel

Blitz hat keine Namensräume. Ein Plugin-Befehl darf nicht mit einem eingebauten Befehl, einem
Schlüsselwort oder einem Befehl eines anderen Plugins zusammenstoßen — weder heute noch nach einem
BLTZNXT-Update, das einen neuen Befehl bringt.

Vorschlag (Frage 2): **Jedes Plugin hat ein Präfix**, und alle seine Befehle beginnen damit
(`Steam…`). BLTZNXT verspricht, keine eingebauten Befehle mit einem bekannten Plugin-Präfix
anzulegen; die Liste der vergebenen Präfixe steht in der Autoren-Doku. Ein Zusammenstoß zweier
Plugins ist ein Übersetzungsfehler, der beide nennt. Eigene Funktionen des Programms mit gleichem
Namen sind ebenfalls ein Fehler mit klarer Meldung.

### Finden und Ausliefern

Vorschlag (Frage 1), so nah wie möglich an Blitz3D, wo Userlibs einfach da waren:

- Plugins liegen in `plugins/<name>/` neben `blitzcc` (für alle Programme) und optional in
  `plugins/` im Projekt- bzw. Programmordner (geht vor).
- Ein Ordner enthält die Bibliothek je Plattform (`<name>.dll`, `<name>.so`, `<name>.dylib`, ohne `lib`-Vorsilbe), die Zusatzdateien
  aus `ship_files`, eine Lizenzdatei, optional Hilfe und Beispiele.
- Der Compiler liest beim Start die Beschreibungsdateien aller gefundenen Plugins (seit PL8;
  vorher lud er sie mit `BLTZ_DESCRIBE`) und kennt damit ihre Befehle. **Ins Programm kommt nur, was es benutzt**: ruft ein Programm keinen `Steam…`-Befehl
  auf, hängt seine EXE nicht von Steam ab.
- Beim Bauen (`-o`) kopiert `blitzcc` die benutzten Plugins samt `ship_files` neben die EXE.
- Fehlt ein Plugin beim Start der EXE, meldet das Programm, **welches** fehlt und wo es gesucht
  wurde, statt mit einem Ladefehler des Systems abzubrechen.
- Die IDE bekommt Plugin-Befehle über die vorhandene Befehlsliste vom Compiler (`-k` und
  `toolchain.symbols()` liefern sie mit, samt Kurzhilfe).

### Was der Compiler erzeugt

Für ein Programm, das Plugins benutzt, gibt der Emitter zusätzlich aus:

1. eine Liste der benutzten Plugins mit erwarteter Plugin-ABI,
2. je benutztem Befehl einen Eintrag (Plugin, Name), den der Lader beim Start auflöst,
3. am Aufrufort: Aufrufrahmen füllen, über den Eintrag aufrufen, Ergebnis lesen.

Aufgelöst wird **beim Start** (`LoadLibrary`/`dlopen`, `bltz_plugin_entry`, Befehle nach Namen
suchen), nicht beim ersten Aufruf: ein fehlendes Plugin oder ein inzwischen entfernter Befehl soll
sofort auffallen, nicht mitten im Spiel. Ist die Plugin-Version neuer und ein Befehl dazugekommen,
schadet das nicht; fehlt ein benutzter Befehl, ist das ein Startfehler mit Name.

### Zusammenhang mit dem Debugger

Das Debugger-Update kommt nach dem Plugin-System. Damit die beiden nicht kollidieren, gilt schon
jetzt:

- Ein Plugin-Aufruf ist für den Debugger **ein** Schritt wie ein eingebauter Befehl; in ein Plugin
  hinein wird nicht verzweigt.
- `core->error` läuft durch denselben Weg wie `bb_RuntimeError`. Sobald die Laufzeit die Zeile
  kennt, nennt auch ein Plugin-Fehler Datei und Zeile, ohne dass Plugins neu gebaut werden.
- `core->log` landet dort, wo `DebugLog` landet.

## Was es für Plugin-Autoren gibt

- `bltznxt_plugin.h`: eine einzige Header-Datei, freie Lizenz (Frage 7), läuft mit C89/C99 und C++.
- Ein Vorlage-Plugin mit Build-Skript für den mitgelieferten MinGW und für Linux-GCC.
- `PLUGIN_AUTHORS.md` (englisch, öffentlich): die Regeln oben, Typen, Lebenszyklus, Namensregel,
  wie man testet, wie man ausliefert.
- Prüfwerkzeug: `blitzcc -plugin-check <ordner>` lädt das Plugin im Beschreibungsmodus und meldet
  Verstöße (fehlendes Präfix, kaputte Signatur, Struktur zu klein, Zusammenstoß).

## Vorschau und Einfrieren

Die Schnittstelle startet als **ABI 0 („Preview“)**: sie darf sich noch ändern, und das steht in
jeder Meldung und in der Doku. **ABI 1 wird erst eingefroren, wenn zwei echte Plugins darauf
laufen**, unter Windows und Linux:

1. `bltztest` — das Test-Plugin der Testreihe: jeder Typ, jede Fehlerart, Handles, Banks, Hooks,
   Strings mit Umlauten, Versionskonflikte.
2. Ein **Steam-Versuch** gegen Valves Test-App-ID 480: Init ohne laufendes Steam, Rückrufe pro
   Bild, Overlay (braucht `bltz.window`), Errungenschaft setzen, fremde DLL ausliefern. Er prüft
   genau die Teile, an denen ein Entwurf am Schreibtisch scheitert. Ob der Versuch schon das
   spätere Steam-Plugin ist oder nur ein Prüfstein, entscheidet das Steam-Konzept.

Was dabei schiefgeht, wird geändert, solange es nichts kostet. Danach gelten die Regeln oben.

## Prüfstand

In `tests/plugins/`, Teil der Testreihe unter Windows und Linux:

| Fall | Erwartung |
|---|---|
| Programm ohne Plugins | erzeugter Code und EXE unverändert gegenüber heute |
| alle Typen hin und zurück | Werte kommen unverändert an, Strings mit Umlauten nach Frage 3 |
| optionale Parameter mit Vorgaben | wie bei eingebauten Befehlen |
| ungültiger Handle, falsche Art, Bank zu klein | Laufzeitfehler im Stil der eingebauten Befehle |
| `core->error` aus dem Plugin | Meldung auf stderr, Programm endet, `unload` läuft |
| Plugin fehlt beim Start | Meldung mit Name und Suchort, kein Systemdialog |
| benutzter Befehl fehlt in neuerer Plugin-Version | Startfehler mit Befehlsname |
| Plugin verlangt neuere ABI | Übersetzungs- bzw. Startfehler mit beiden Versionen |
| Plugin mit kleinerer Struktur (simuliert „alt“) | lädt, neue Felder haben ihre Vorgabe |
| Namenszusammenstoß (Plugin/Plugin, Plugin/eigene Funktion) | Übersetzungsfehler, der beide nennt |
| Plugin mit MSVC gebaut, Programm mit MinGW | läuft (kein gemeinsamer Heap nötig) |
| `-o`: Plugin und `ship_files` | liegen neben der EXE; EXE läuft aus anderem Ordner |
| IDE | Plugin-Befehle gefärbt, vervollständigt, Kurzhilfe (PL6: über `-plugin-list`) |
| Plugin-Konstanten (PL6) | Werte aller Typen kommen an; eigene Deklaration geht vor; ohne Plugin zur Laufzeit |
| `-plugin-check` (PL6) | nennt fehlende und nicht ausgelieferte Abhängigkeiten, Rückgabe 1 bei Fehlern |
| Vorlage (PL6) | `sdk/plugin_template` baut, besteht `-plugin-check`, `test.bb` läuft |
| Plugin mit Vorschau-ABI 0 (PL7) | abgelehnt mit beiden Versionen und „must be rebuilt“ |
| `bltz.window` mit Display (PL7) | mit Fenster System, Fenster und Display; ohne Fenster nichts davon |
| `frame`-Hook | wird in `Flip`, `Delay`, `WaitKey` aufgerufen |
| Kein Plugin-Code beim Übersetzen (PL8) | `bltzmarker` wird bei Übersetzen, `+k`, `-k`, `-plugin-list` nicht geladen |
| Beschreibungsdatei (PL8) | fehlt, veraltet, verfälscht, kaputt: Plugin übergangen mit Warnung; Lüge fällt beim Start auf |
| Freigabe (PL9) | Projekt-Plugin ohne Freigabe: Fehler am Aufruf, nicht kopiert; unbenutzt still; `-trust-plugin` → läuft; `-untrust-plugin` → wieder Fehler; ausgetauschte Zusatzdatei mit neuer Beschreibung → nicht freigegeben; installiertes braucht keine |
| Zusatzdateien (PL9) | geänderte Datei → übergangen; `SDL3.dll` in `ship_files` → `-plugin-check` Fehler |
| Überdecken, Ausgabe (PL9) | Projekt-Plugin über installiertem → Warnung; „Using plugins: …“ auf der Konsole und als Fortschrittszeile für die IDE |

## Arbeitspakete

| # | Paket | Fertig, wenn |
|---|---|---|
| PL0 | Konzept, Fragenkatalog beantwortet, VISION.md angeglichen | Entscheidungen in diesem Papier |
| PL1 | `bltznxt_plugin.h` (ABI 0), Lader als Runtime-Header, `bltztest` mit Grundtypen | Testprogramm ruft `bltztest`-Befehl unter Windows und Linux |
| PL2 | Compiler: Plugins finden, beschreiben, Befehle in den semantischen Pass, Emitter, `-k` | Plugin-Befehle übersetzen, Fehler bei Zusammenstoß, IDE zeigt sie |
| PL3 | Strings, Banks, Handles, Fehler, Log | Prüfstand-Fälle zu Typen und Fehlern grün |
| PL4 | Hooks, `bltz.window`, Ausliefern mit `-o`, Meldungen bei fehlendem Plugin | Prüfstand-Fälle zu Lebenszyklus und Auslieferung grün |
| PL5 | Steam-Versuch gegen App-ID 480 | Init, Rückrufe, Overlay, Errungenschaft laufen; Änderungsliste an der ABI |
| PL6 | Änderungen aus PL5 einarbeiten, `-plugin-check`, Vorlage, `PLUGIN_AUTHORS.md` | Autor kann ohne BLTZNXT-Quelltext ein Plugin bauen |
| PL7 | ABI 1 einfrieren, Release | Regeln gelten, Doku öffentlich |
| PL8 | Beschreibungsdatei statt Laden beim Übersetzen (Sicherheit, vor dem Release) | Compiler und IDE führen keinen Plugin-Code aus |
| PL9 | Freigabe von Projekt-Plugins, Hashes der Zusatzdateien, Überdecken, Plugin-Zeile (Sicherheit, vor dem Release) | fremder Binärcode läuft nur nach ausdrücklicher Zustimmung |

## Fragenkatalog

1. **Finden der Plugins**: Wie oben vorgeschlagen automatisch aus `plugins/` (wie früher die
   Userlibs, nur Benutztes kommt in die EXE)? Oder soll ein Programm seine Plugins ausdrücklich
   nennen, mit einer neuen Anweisung im Quelltext oder in der `.bltzprj`?
   *Empfehlung: automatisch.* Keine neue Sprache, alte Gewohnheit, und das Programm hängt trotzdem
   nur an dem, was es benutzt.
2. **Namen**: Pflicht-Präfix je Plugin (`Steam…`), oder freie Namen mit Fehler bei Zusammenstoß?
   *Empfehlung: Präfix.* Nur so kann BLTZNXT später neue Befehle anlegen, ohne fremde Plugins zu
   brechen.
3. **Kodierung von Strings an der Grenze**: UTF-8 (der Host wandelt aus und nach Windows-1252),
   oder die Bytes so, wie sie im Programm stehen?
   *Empfehlung: UTF-8.* Steam, Discord und fast jede heutige Bibliothek erwarten UTF-8. Zeichen,
   die es in Windows-1252 nicht gibt, kommen auf dem Rückweg als `?` an.
4. **Nur fertige Bibliotheken**, oder später auch C-Quelltext-Plugins, die `g++` gleich ins
   Programm übersetzt (der Compiler ist ja dabei)?
   *Empfehlung: nur Bibliotheken für ABI 1.* Quelltext-Plugins wären an die g++-Version gebunden
   und brechen Ziel 1.
5. **Platz im Release-Plan**: Plugin-System als eigenes Update vor dem Debugger (Reihenfolge
   Plugins → Debugger → Debugger in der IDE → Steam), mit dem Steam-Versuch nur intern als
   Prüfstein? Oder nur die Vorschau (ABI 0) veröffentlichen und ABI 1 erst mit dem Steam-Update?
   *Empfehlung: eigenes „Plugin Update“ mit ABI 1*, sobald PL5 bestanden ist. Wer früh Plugins
   baut, bekommt dann gleich den festen Vertrag.
6. **Grafik im ersten Schritt ausdrücklich nicht** (kein OpenGL-Kontext, keine Texturen für
   Plugins), sondern als späterer Teil nach Materialien/Shadern — einverstanden?
7. **Lizenz von `bltznxt_plugin.h` und Vorlage**: zlib wie Blitz3D und SDL, damit auch
   geschlossene und kommerzielle Plugins erlaubt sind?
8. **Name nach außen**: „Plugins“ und Ordner `plugins/`? (Der Ordner `userlibs/` bleibt nur für
   die Meldung bei alten `.decls`.)
