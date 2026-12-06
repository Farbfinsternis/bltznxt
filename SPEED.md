# BLTZNXT — Speed-Update (Konzept)

Stand: 2026-12-06 · **S0–S5 umgesetzt**, offen: Testpaket beim externen Tester ·
**Entscheidungen getroffen** (Fragenkatalog am Ende, alle
Empfehlungen vom Nutzer übernommen 2026-12-05). **Kein eigenes Release mehr** (Nutzer
2026-12-06): Speed, Debugger und Debugger in der IDE erscheinen zusammen als „Debugger Update“
0.10.0, danach Steam. Buglist: WEAK-29
(Übersetzungszeit), WEAK-01 (alles in Headern).

## Stand S5 (2026-12-06) — Pakete, Linux, Blitz3D-IDE

Geprüft mit Testpaketen (`--label test1 --verify`), der Compiler blieb unverändert:

- **Windows-Paket:** alle Prüfungen grün, ZIP 210 MB (0.9.0: 208 MB). Entpackt an anderem Ort,
  mit Leerzeichen oder Umlaut im Pfad und schreibgeschützt: passt jeweils ohne Neubau, `Print "hi"`
  1,2 s (allererster Lauf 3,3 s).
- **Linux-Paket** (WSL, Ubuntu 24.04): alle Prüfungen grün samt IDE-Start. Passt der Stempel nicht
  (anderes g++) und ist der Ordner schreibgeschützt, baut blitzcc die Laufzeit einmal in den
  Zwischenspeicher des Nutzers: erster Bau 27 s, danach 0,7 s. Steht so in der README des Pakets.
- **Blitz3D-IDE** (`scripts/blitzide_sim.cpp`, nachgebauter Blitz3D-Ordner mit Junctions auf das
  Paket): Start, Prüfen, Fehlerort und „Create Executable“ in Ordnung, BirdDemo 2,3 s. Fehlt die
  Laufzeit, erscheint „Building runtime (once)...“ als Fortschritt, einmalig 43 s; sie lag danach
  im Zwischenspeicher statt in `libs/runtime` (Ursache nicht untersucht, funktioniert).
- **BLTZNXT-IDE:** Unit 228/228, Rauchtest mit dem Compiler des Pakets, UI-Test 235/235. Die IDE
  aus dem Windows-Paket findet ihren eigenen Compiler und baut damit; ihr Fenster wurde dort nicht
  geöffnet.
- **Plugins:** die Vorlage baut und läuft aus beiden Paketen.

Behoben an den Paketskripten:

- Lag eine passende Laufzeit im Zwischenspeicher des Nutzers, baute `-build-runtime` keine ins
  Paket, und der Paketbau brach ab. Der Ort ist jetzt über `BLTZNXT_RUNTIME_DIR` vorgegeben.
- `--label <name>` für Testpakete. Ohne Label bricht der Bau ab, wenn `v<Version>` schon auf einem
  anderen Commit veröffentlicht ist; sonst ersetzte ein Testlauf das Release-Paket in `dist/`.
- Die `.sha256` des Windows-Pakets hat jetzt LF; mit CRLF scheiterte `sha256sum -c`.

## Stand S3/S4 (2026-12-05) — die Laufzeit als Bibliothek

- **`bb_api.h`** ist alles, was ein übersetztes Programm sieht: ganz `bb_string.h`, `bb_math.h`,
  `bb_object.h` (mit `bb_numconv.h`) und neu `bb_data.h` (Data/Read/Restore, aus
  `bb_runtime.h`) und `bb_peek.h` (Handle-Tabelle der Banks, Peek/Poke, aus `bb_bank.h`); die
  Templates `bb_Print`/`bb_Write` (geben über `bb_console_out_` aus); `bb_debug_build_`, die
  Puffer-Kennungen und `bb_active_buffer_`; von allen anderen Befehlen nur die Deklaration mit
  Vorgabewerten. Einmal per Skript erzeugt, seitdem von Hand gepflegt.
- **Die übrigen 41 Header:** 547 Befehlsdefinitionen ohne `inline` und ohne Vorgabewerte. Ein
  neuer Befehl: Definition so im Header, Deklaration mit Vorgaben in `bb_api.h`.
- **`bb_runtime.cpp`** = `bb_runtime.h` + `bb_plugin.h` in einer Einheit. `bb_runtime.h` bindet
  `bb_api.h` zuerst ein, also prüft g++ jede Definition gegen ihre Deklaration (Rückgabetyp,
  Parameter); `-Werror=missing-declarations` bricht bei einem Befehl ohne Deklaration ab.
  `libbltzrt.a` = `bb_thirdparty.o` + `bb_runtime.o` (Stempel „bltzrt 2“), einmal gebaut in
  rund 38 s (Windows) bzw. 27 s (WSL).
- **Emitter:** `#ifdef BB_PREBUILT_RUNTIME` → `bb_api.h`, sonst `bb_runtime.h` (`-monolithic`).
- **Plugins:** `bb_plugin.h` gehört zur Laufzeit. Das Programm sieht `bb_plugin_call.h`:
  Aufrufrahmen `bltz_call` und die Templates `bb_plugin_call_*_`; Binden, Vorgaben, Aufruf und
  Fehler sind Laufzeitfunktionen (`bb_plugin_begin_`, `_ptype_`, `_put_`, `_finish_`,
  `_ret_str_`). `BB_VERSION` → `bb_version_`, gesetzt in `main()` vor `bb_plugin_start_()`.
  Mit `-monolithic` holt `bb_plugin_call.h` am Ende `bb_plugin.h` ganz ins Programm.
- **`scripts/gen_commands.py`** liest außer `inline`-Signaturen jetzt die Deklarationen
  (`…);`), nicht die Definitionen ohne `inline`; `commands.h` bleibt gleich (575 Befehle).
  Dafür brauchten vier Deklarationen ihre Namen in `/*…*/` zurück (`ScaleEntity`, `CallDLL`,
  `SetCubeFace`, `SetCubeMode`).

**Geschwindigkeit der Programme.** Zwei Befunde, beide behoben:

- Peek/Poke als Aufruf der Laufzeit: Banks im Benchmark 35 % langsamer. Darum `bb_peek.h`
  (die acht Peek/Poke-Befehle samt Handle-Tabelle) ganz in `bb_api.h`.
- `bb_RuntimeError` endet mit `exit(1)`; mit dem Körper sah g++ das, mit der bloßen
  Deklaration nicht, unter Linux kosteten die Bank-Schleifen so 5–8 %. Die erste Deklaration
  (`bb_string.h`) ist jetzt `[[noreturn]]`.

Mathe lag unter Windows zeitweise 4–5 % hinten, bei gleichem Maschinencode der Schleife (nur
die Lage im Speicher anders); nach den beiden Änderungen im Rauschen.

**Gemessen** (`scripts/measure_speed.sh 3`, Windows, Median aus 3; WSL: Ubuntu 24.04, g++ 13.3):

| Programm | S0 | S1 | S3/S4 | EXE S0 → S3/S4 |
|---|---|---|---|---|
| `Print "hi"` | 11,1 s | 7,0 s | 1,0 s | 3.138.660 → 4.810.917 B |
| BirdDemo | 21,4 s | 17,4 s | 1,9 s | 4.133.263 → 4.860.230 B |
| BLTZCRFT | 25,4 s | 21,5 s | 7,7 s | 4.354.339 → 5.209.447 B |
| Blox'n'Balls | 24,5 s | 20,5 s | 4,1 s | 4.328.592 → 5.001.131 B |
| speed_bench | 13,6 s | 7,4 s | 1,5 s | 3.167.079 → 4.834.949 B |
| `Print "hi"` (WSL) | 5,1 s | — | 0,8 s | |

BLTZCRFT bleibt bei knapp 8 s: dort ist das Programm selbst groß (rund 6.000 Zeilen Blitz-Code,
Blox'n'Balls 2.600).

Benchmark (ms) S0 → S3/S4: strings 381 → 392, math 586 → 541, types 308 → 305, banks 339 → 327,
arrays 384 → 377, gesamt 1.993 → 1.959; Prüfsumme 190399284 unverändert. Unter Linux (WSL,
abwechselnd gegen den alten Stand gemessen) ebenso gleich auf.

Suite: Windows 513/513 (17,6 min statt rund 25), Linux 494 bestanden, 17 begründet
übersprungen, 1 Netz-Test (`net/listserver/c (IPv6)`) fiel unter der Last beider Suiten
gleichzeitig aus und lief allein durch (Netz-Tests 40/40). Der Lauf fand dabei einen Fehler
im Testskript: `tee /dev/stderr` leert unter Git Bash eine umgeleitete Logdatei; die Ausgabe
der Netz- und Plugin-Tests wird jetzt erst gesammelt, dann gezeigt.

**Abweichungen vom Entwurf:**

- **EXE-Größe:** wächst um 0,7 bis 1,7 MB (Tabelle oben; `Print "hi"` gestrippt 1,2 → 2,4 MB). Das Linkerskript von MinGW
  hält `.pdata`/`.xdata` mit `KEEP` fest, und die halten jede Funktion mit Unwind-Info:
  `--gc-sections` warf aus `bb_runtime.o` nur 15 Abschnitte weg. Deshalb ohne
  `-ffunction-sections`/`--gc-sections`. Abhilfe brächte nur die Aufteilung in viele
  Archiv-Mitglieder (die „echte Trennung“ aus Frage 1) — erst, wenn die Größe stört.
- **gdi32** wird jetzt immer gelinkt (Gamma, Systemschriften); bisher kam es nur mit
  `-mwindows`.
- **`-monolithic`** übersetzt jetzt alle Befehle mit (sie sind nicht mehr `inline`): `Print "hi"`
  rund 38 s statt 11 s. Als Notausgang und für Vergleiche reicht das.
- Der Plugin-Prüfstand `tests/plugins/harness.cpp` linkt unter Windows `-lwinmm` dazu.

## Befund für S3 (2026-12-05) — Zuschnitt von `bb_api.h`

- **Leicht und heiß, bleiben ganz im Programm:** `bb_string.h`, `bb_math.h`, `bb_object.h`,
  `bb_numconv.h` (zusammen rund 1.100 Zeilen, nur Standardbibliothek). Dort liegen die
  Umwandlungen und Vergleiche des Emitters (`bb_ToInt`, `bb_ToFloat`, `bb_eq_`, `bb_not_`,
  `bb_IDivC_`, `bb_Pow`, `bb_CaseEq`, `bb_ToNum`) und die Typlisten (`bb_ref`, `bb_obj_*`).
  `bb_api.h` bindet sie ein; g++ kann sie weiter in Schleifen des Programms einsetzen.
  `inline`-Variablen darin gibt es dann im Programm und in der Laufzeit — der Linker legt sie
  zusammen (gleicher Header, gleiche Schalter).
- **Aus `bb_runtime.h` ins Programm:** `bb_DataVal`, `bb_data_pool_`, `bb_DataRead`,
  `bb_DataRestore` (Data-Anweisungen) — prüfen, ob leicht genug, sonst deklarieren.
- **Deklariert:** alle Befehle `bb_<Groß>…` der übrigen Header (Grafik, 3D, Ton, Datei, Netz,
  Lader …), dazu `bbInit`, `bbEnd`, `bb_RuntimeError`, `bb_debug_build_`. Rückgabe- und
  Parametertypen sind nur `void`/`int`/`float`/`bool`/`double`/`bbString` — keine SDL-Typen.
  9 Befehle sind überladen, rund 120 haben Vorgabewerte; 8 davon (`bb_LockBuffer` …
  `bb_CopyPixelFast`) haben `= bb_active_buffer_` — die Variable wandert dafür nach `bb_api.h`.
- **Plugins:** `bb_plugin.h` (nur von Programmen mit Plugins eingebunden) zieht heute
  `bb_system.h`/`bb_bank.h` und damit `windows.h`/SDL nach — in S4 in die Laufzeit holen,
  dann auch `BB_VERSION` als Wert.

## Stand S2 (2026-12-05) — die Schalter werden Werte

- `BB_DEBUG` → `inline bool bb_debug_build_` (`bb_graphics2d.h`); das erzeugte `main()` setzt
  `bb_debug_build_ = BB_DEBUG;` (Vorgabe 0 im Header), `BB_DEBUG` gibt blitzcc nur dem
  Programm mit. Erzeugtes C++ aller 409 Tests und Beispiele: genau diese eine Zeile neu.
- `BB_APP_ICON` → Zeiger `bb_app_icon_data_`/`bb_app_icon_size_` (leer), gesetzt über
  `bb_set_app_icon_` (nicht `inline`, genau eine Definition) aus der Icon-Einheit beim Start
  (statische Initialisierung). Gegentest: mit Icon-Einheit 4 Bytes angemeldet, ohne leer.
- `BB_VERSION` bleibt bis S4 (siehe oben).
- Suite 513/513 (Windows).

## Stand S1 (2026-12-05) — Fremdbibliotheken fertig übersetzt

- **`src/compiler/bb_thirdparty.cpp`** enthält die Implementierungen von stb_image, dr_mp3 und
  stb_vorbis. `bb_image.h` und `bb_sound.h` binden sie mit `-DBB_PREBUILT_RUNTIME` nur noch als
  Deklarationen ein; ohne den Schalter (`-monolithic`, oder ein mit `-c` erzeugtes C++ allein
  übersetzt) wie früher samt Implementierung.
- **Fertige Laufzeit** (`blitzcc.cpp`, `ensureRuntime`): Archiv `libbltzrt.a` aus den Quellen in
  `kRuntimeSources`, übersetzt mit `-O2 -fwrapv -fno-strict-aliasing` (Windows dazu
  `-Wa,-mbig-obj`), gepackt mit `ar` neben g++. Linkt hinter dem Programm, vor SDL.
- **Stempel** `libbltzrt.stamp`: SHA-256 über alle Dateien, die die Laufzeit-Quellen,
  `bb_runtime.h` und `bb_plugin.h` über `#include "..."` erreichen (relative Pfade + Inhalt;
  reine Compiler-Header wie `emitter.h` gehören nicht dazu), die Schalter, SDL3_ttf
  ja/nein (Linux: eigene oder System-SDL) und Name + Größe von g++. Bewusst **ortsunabhängig**
  (keine absoluten Pfade, keine Dateizeiten), damit die im Paket mitgebrachte Laufzeit auch nach
  dem Entpacken an anderer Stelle passt.
- **Ablage:** `libs/runtime/` neben den Laufzeit-Quellen (`src/compiler/../../libs`, nicht im
  Arbeitsordner gesucht — ein Projekt mit eigenem `libs/` bekäme sie sonst hineingelegt); nicht
  beschreibbar → `%LOCALAPPDATA%\BLTZNXT\runtime\<stempel16>` bzw.
  `$XDG_CACHE_HOME/bltznxt/runtime/<stempel16>`; `BLTZNXT_RUNTIME_DIR` ersetzt den Ort. Gebaut
  wird in `build-<pid>/`, eingesetzt per Umbenennen (Stempel zuletzt); sperrt ein anderer Bau das
  alte Archiv, linkt blitzcc die eigene Kopie.
- **Fortschritt:** „Building runtime (once)...“ als Konsolenzeile bzw. Fortschrittszeile (IDE).
- **Neue Schalter:** `-monolithic` (alles in einer Einheit wie vorher), `-build-runtime` (nur
  Laufzeit bauen/prüfen, Ort ausgeben).
- **Pakete:** `package_release.py` und `package_linux.sh` nehmen die `.cpp` der Laufzeit mit,
  bauen die Laufzeit mit dem blitzcc des Pakets (`add_runtime` bzw. „... runtime“) und prüfen
  in `--verify`, dass sie ohne Neubau passt. Das Windows-Paket bringt dafür `ar.exe` mit.
- **Geprüft:** Suite Windows 513/513 (mit dem ersten S1-Stand); danach Stempel (6 Fälle: Kopie
  an anderem Ort passt, `emitter.h` baut nicht neu, `bb_math.h`/`plugin_deps.h`/`stb_image.h`
  schon), drei gleichzeitige Bauten (3 Runden, zuerst fiel dabei ein fremder Arbeitsordner der
  Aufräumung zum Opfer — behoben), Projekt mit eigenem `libs/` bleibt leer, MP3 und OGG laden
  (Windows, WSL, mit und ohne `-monolithic`), WSL-Bildtests, IDE-Smoketest.
- **Gemessen** (Median aus 3, vorher → nachher): `Print "hi"` 11,1 → 7,0 s, BirdDemo 21,4 →
  17,4 s, BLTZCRFT 25,4 → 21,5 s, bnb 24,5 → 20,5 s, speed_bench 13,6 → 7,4 s. EXE je rund
  200 KB kleiner. Benchmark unverändert (1.960 ms, Prüfsumme gleich). WSL: Hello 5,1 s.

## Stand S0 (2026-12-05) — Messlatte

`scripts/measure_speed.sh [runden]` baut einige Programme (ohne sie zu starten, also ohne
Fenster) und lässt den Konsolen-Benchmark `tests/bench/speed_bench.bb` laufen (Zeichenketten,
Mathe, Typlisten, Banks, Arrays; die Suite nimmt ihn nicht mit). Median aus 3 Runden, vor dem
Umbau (HEAD 1c1f881):

| Programm | Bauzeit | EXE |
|---|---|---|
| `Print "hi"` | 11,1 s | 3.138.660 B |
| BirdDemo | 21,4 s | 4.133.263 B |
| BLTZCRFT | 25,4 s | 4.354.339 B |
| Blox'n'Balls | 24,5 s | 4.328.592 B |
| speed_bench | 13,6 s | 3.167.079 B |

Benchmark (ms): strings 381, math 586, types 308, banks 339, arrays 384, gesamt 1.993;
Prüfsumme 190399284 (muss nach jedem Paket gleich bleiben).

Bildraten von BLTZCRFT und bnb (Fenster, Fokus) erst mit OK des Nutzers.

## Ziel

F5 startet ein Programm in wenigen Sekunden statt einer halben Minute. Gemessen wird an der
BirdDemo (`F:\dev\Blitz3D\samples\AGore\BirdDemo`): heute 24 s, Ziel **unter 3 s** bei
unveränderter Laufzeit-Geschwindigkeit der Programme. So macht es Blitz3D: die Laufzeit kommt
fertig übersetzt mit, übersetzt wird nur das Programm.

Nicht Ziel: ein schnelleres g++, ein eigener Codegenerator, Übersetzen „im Hintergrund“.

## Messung (2026-12-05, Windows, g++ 14.2, 16 Kerne)

| Schritt (BirdDemo, Release `-O2`) | Zeit |
|---|---|
| Blitz-Code → C++ (blitzcc) | 0,13 s |
| g++ liest die Header (257.000 Zeilen nach dem Präprozessor) | ~4,7 s |
| g++ übersetzt stb_image, dr_mp3, stb_vorbis (2,3 + 0,9 + 1,4 s) | ~4,5 s |
| g++ optimiert die benutzte Laufzeit | ~11 s |
| g++ übersetzt die 560 Zeilen der BirdDemo | ~1 s |
| Linken | 0,3 s |
| **gesamt** | **24 s** |

Gegenproben: `Print "hi"` 11,4 s, minimales 3D-Programm 20,4 s, BirdDemo mit `-O0` 11,7 s.

- **Verworfen: vorkompilierter Header (`.gch`).** 21,5 → 19,3 s bei 400 MB Datei. Die Zeit steckt
  im Optimieren, nicht im Einlesen.
- **Verworfen: `-O0` für Release.** Die Laufzeit wird um ein Vielfaches langsamer (BLTZCRFT
  Faktor 20, `samples/bltzcrft/PROTOKOLL.md`).
- **Prototyp (nur Scratchpad):** freie `inline`-Funktionen per Makro auf
  `inline __attribute__((gnu_inline,noinline))`, Laufzeit einmal mit `-fkeep-inline-functions`
  übersetzt (62 s, einmalig). Das Programm linkt dagegen, es fehlten nur `-lgdi32 -loleaut32`;
  `Print "hi"` dann 6,6 s, fast nur noch Einlesen. Die BirdDemo hing so aber über 4 min in g++ —
  der Makro-Weg über `gnu_inline` ist zu wackelig und wird nicht weiterverfolgt.

## Ausgangslage im Code

- Die Laufzeit sind 27.600 Zeilen in `src/compiler/bb_*.h`, alles `inline` (rund 1.600 freie
  Funktionen, davon 720 Befehle `bb_*`). Das erzeugte C++ beginnt mit genau einer Zeile
  `#include "bb_runtime.h"`.
- **Programmabhängige Schalter gibt es nur drei:** `BB_DEBUG` (eine Stelle: Vorgabe Fenster oder
  Vollbild bei `Graphics3D` Modus 0, `bb_graphics2d.h`), `BB_APP_ICON` (Icon aus eigener
  Übersetzungseinheit, `bb_image.h`/`bb_graphics2d.h`) und `BB_VERSION` (vom Emitter vor
  `bb_plugin.h` gesetzt). `BB_HAS_SDL3_TTF` hängt nur an der Installation, `_WIN32` am System.
  Damit kann **eine** fertig übersetzte Laufzeit alle Programme bedienen.
- **Was das erzeugte C++ aus der Laufzeit benutzt** (alle 405 übersetzbaren `.bb` aus `tests/`
  und `samples/` geprüft): rund 540 Befehle `bb_*` und etwa 35 interne Namen — `bbString`,
  `bbInit`, `bbEnd`, `bb_ref`, `bb_obj_*` (Typlisten, Handles), `bb_eq_`/`bb_ne_`/… ,
  `bb_plugin_call_*`, `bb_plugin_slot_`, `bb_plugin_start_`, `bb_data_pool_`, `BB_VERSION`.
- Das erzeugte C++ verlässt sich auf **C++-Vorgabewerte** (`bb_CreateCamera()`, `bb_Flip()`). Die
  Vorgaben müssen also in der Schnittstelle stehen, die das Programm sieht.
- Templates (`bb_object.h` 24, `bb_math.h` 16, einzelne sonst) und winzige Umwandlungen
  (`bb_ToInt`, `bb_ToFloat`, …) sind heiß und bleiben im Header, damit g++ sie im Programm
  einsetzen kann.
- Hooks (`bb_entity_quit_hook_` u. a.) sind Funktionszeiger innerhalb der Laufzeit, unkritisch.
  Die Plugin-Schnittstelle (ABI 1) ist eine C-Tabelle von Zeigern und ändert sich nicht.

## Entwurf

### Zwei Schichten

1. **`bb_api.h` — was das Programm sieht.** Deklarationen aller Befehle mit ihren Vorgabewerten,
   dazu die Templates und die winzigen heißen Helfer mit Körper. Braucht nur Standard-Header
   (`<string>`, `<vector>`, `<array>`, `<cmath>`), kein SDL, kein `windows.h`. Erwartet: unter
   1 s Einlesen statt 4,7 s.
2. **Die Laufzeit-Bibliothek — einmal übersetzt.** Eine Übersetzungseinheit `bb_runtime.cpp`
   bindet `bb_api.h` und dann die heutigen Header ein; die Befehle verlieren dort ihr `inline`
   und ihre Vorgabewerte (die stehen in `bb_api.h`), alles Interne bleibt wie es ist. Übersetzt
   mit `-O2 -fwrapv -fno-strict-aliasing -ffunction-sections -fdata-sections` zu
   `libbltzrt.a`; das Programm linkt mit `-Wl,--gc-sections`, die EXE bleibt so klein wie heute.

Die Prüfung hält beide Schichten zusammen, ohne Parser für C++-Signaturen:

- Weil `bb_runtime.cpp` erst `bb_api.h` sieht, meldet g++ jede Definition, deren Rückgabetyp
  von der Deklaration abweicht, als Fehler.
- `-Werror=missing-declarations` beim Bau der Bibliothek: ein Befehl ohne `inline`, der nicht in
  `bb_api.h` steht, bricht den Bau ab.
- Ein Prüflauf übersetzt ein Programm, das die Adresse jeder Deklaration aus `bb_api.h` nimmt,
  und linkt es gegen die Bibliothek: eine Deklaration ohne passende Definition (andere
  Parameter = anderer Name beim Linker) fällt dort auf.

### Fremdbibliotheken

stb_image, dr_mp3 und stb_vorbis kommen mit ihrer Implementierung in eine eigene
Übersetzungseinheit der Bibliothek (`bb_thirdparty.cpp`); die Laufzeit-Header binden sie nur
noch als Deklarationen ein. Das spart allein ~4,5 s je Bau und ist der erste, kleine Schritt.

### Die drei Schalter werden Werte

- `BB_DEBUG` → Variable `bb_debug_build_`, gesetzt am Anfang des erzeugten `main()`.
- `BB_APP_ICON` → zwei Zeiger in der Laufzeit (Daten, Größe), standardmäßig leer; die
  Icon-Übersetzungseinheit setzt sie beim Start. Ohne Icon tut `bb_apply_app_icon_` nichts.
- `BB_VERSION` → Variable, gesetzt vom erzeugten Code.

Das erzeugte C++ aller Tests ändert sich dabei nur um diese Zeilen (prüfbar wie in PL2).

### Wo die fertige Laufzeit liegt und wer sie baut

- **Paket:** `build_windows.bat`, `build_linux.sh` und die Paketbauer übersetzen die Bibliothek
  mit; das Paket bringt sie fertig mit (`lib/runtime/<system>/libbltzrt.a` samt Stempel). Ein
  Nutzer wartet nie auf sie.
- **Stempel:** SHA-256 über alle Laufzeit-Header, die Fremdbibliotheken, die Schalter und
  `g++ --version`. Passt er nicht (Entwicklung: Header geändert), baut blitzcc die Bibliothek
  vor dem Programm neu und sagt das im Fortschritt („Building runtime …“). Ist der Ordner nicht
  beschreibbar, landet sie im Zwischenspeicher des Nutzers (`%LOCALAPPDATA%\BLTZNXT\runtime`,
  unter Linux `$XDG_CACHE_HOME/bltznxt/runtime`).
- **Neubau dauert** mit einer Übersetzungseinheit rund eine Minute (Prototyp: 62 s). Das trifft
  nur die Entwicklung nach einer Header-Änderung. Wird das lästig, lässt sich die Bibliothek
  später auf mehrere Einheiten verteilen und parallel bauen (echte Trennung je Header, WEAK-01);
  `bb_api.h` bleibt dabei dieselbe.
- **Notausgang:** ein Schalter (Arbeitsname `-monolithic`) baut wie heute alles in einer
  Einheit. Er dient dem Vergleich in der Suite und als Rückweg, falls ein System Probleme macht.

### Debug-Bau

`blitzcc -d` (seit DB1 Marken und `-O1`, vorher `-O0 -g`) linkt dieselbe optimierte Laufzeit: Fehlersuche gilt dem eigenen Code.
Braucht der Debugger später eine Laufzeit mit Symbolen oder Haltepunkt-Hooks, kommt eine zweite
Bibliothek mit eigenem Stempel dazu — das entscheidet das Debugger-Update.

### Geschwindigkeit der Programme

Ein Befehl aus der Bibliothek ist ein echter Funktionsaufruf; g++ kann ihn nicht mehr in eine
Schleife des Programms einsetzen. Blitz3D hat es genauso gemacht. Damit nichts unbemerkt
langsamer wird:

- Messlatte vor dem Umbau: ein Konsolen-Benchmark (Zeichenketten, Mathe, Typlisten, Banks,
  Arrays — ohne Fenster) und die Bildrate von BLTZCRFT und Blox'n'Balls im Autoplay.
- Was messbar verliert, wird als heißer Helfer mit Körper nach `bb_api.h` geholt.

## Arbeitspakete

| Paket | Inhalt | fertig, wenn |
|---|---|---|
| **S0** | Messlatte: Bauzeiten (Print, BirdDemo, BLTZCRFT, bnb), EXE-Größen, Konsolen-Benchmark; Bildraten nach OK des Nutzers | Zahlen in diesem Dokument |
| **S1** | Fremdbibliotheken in eigene, fertig übersetzte Einheit; Stempel- und Ablage-Mechanik hier zum ersten Mal | ~4,5 s weniger, Suite grün |
| **S2** | Die drei Schalter werden Werte | erzeugtes C++ nur um diese Zeilen anders, Suite grün |
| **S3** | `bb_api.h` + Prüfungen; Befehle in den Headern ohne `inline`/Vorgaben | `-monolithic` baut weiter, alle Prüfungen grün |
| **S4** | Laufzeit als Bibliothek, Programm sieht nur `bb_api.h`; Linken mit `--gc-sections` | BirdDemo < 3 s, Suite grün, Benchmark ohne Verlust |
| **S5** | Linux, Pakete (Windows/Linux) bringen die Bibliothek mit, Blitz3D-IDE-Modus, Plugins | Paketprüfungen grün, WSL-Suite grün |
| **S6** | ~~Release „Speed Update“~~ entfällt (Nutzer 2026-12-06): Teil des „Debugger Update“ 0.10.0; vorher ein Testpaket für den externen Tester | Testpaket gelaufen |

Später, nur bei Bedarf: Bibliothek auf mehrere Einheiten verteilen (schnellerer Neubau).

## Fragenkatalog

**Alle Empfehlungen vom Nutzer übernommen (2026-12-05).**

1. **Weg:** erst `bb_api.h` + eine Bibliothek aus *einer* Einheit (kleiner Umbau, Neubau ~1 min
   bei Header-Änderungen), echte Trennung je Header nur, wenn der Neubau stört?
   *Empfehlung: ja.* Die echte Trennung fasst alle 27.600 Zeilen an und bringt für Nutzer
   nichts zusätzlich; `bb_api.h` braucht sie ohnehin als ersten Schritt.
2. **Ablage:** Paket bringt die Bibliothek fertig mit, blitzcc baut sie bei falschem Stempel
   selbst neu, Rückfall in den Zwischenspeicher des Nutzers? *Empfehlung: ja.*
3. **Geschwindigkeit:** Welcher Verlust ist hinnehmbar, bevor ein Befehl als heißer Helfer in
   den Header wandert? *Empfehlung: messbar kein Verlust bei den Bildraten von BLTZCRFT und
   bnb; beim Konsolen-Benchmark höchstens 5 % je Teil.*
4. **Notausgang `-monolithic`:** behalten, auch nach dem Release? *Empfehlung: ja, mindestens
   bis zum Steam-Update; er kostet nichts und macht Vergleiche einfach.*
5. **Debug-Bau** linkt die optimierte Laufzeit; eine zweite Bibliothek erst, wenn der Debugger
   sie braucht? *Empfehlung: ja.*
6. **Release:** eigenes Release „Speed Update“ als 0.10.0, Themen-Logo vom Nutzer?
   *Empfehlung: ja.* **Überholt (Nutzer 2026-12-06):** gemeinsames Release mit Debugger und
   Debugger in der IDE. Dringende Fehler bis dahin als 0.9.x von einem Zweig ab `v0.9.0`.
