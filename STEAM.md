# BLTZNXT — Steam (Konzept)

Stand: 2026-12-10 · **Konzept, Entscheidungen getroffen, experimentell** (Fragenkatalog am Ende, alle Empfehlungen
vom Nutzer übernommen 2026-12-07). Grundlage des „Steam
Update“, Vorschlag 0.11.0. Baut auf dem Plugin-System ([PLUGINS.md](PLUGINS.md), Steam-Versuch PL5)
und den Projekten der IDE auf ([ide/PLAN.md](ide/PLAN.md), P9 und P10).

## Einstufung: experimentell (Nutzer 2026-12-10)

Einen ganzen Weg bis Steam können wir nicht prüfen: Dafür bräuchte es eine eigene App-ID (Frage 5). Das
Steam-Update gilt deshalb als **experimentell**. Mindestens ein Nutzer will mit BLTZNXT direkt für Steam
arbeiten, vermutlich mehr; ihre Rückmeldungen sind der Test, den wir selbst nicht machen können.

- **IDE:** Beide Menüpunkte tragen „(experimental)“. Das Einrichten sagt, was geprüft ist (die Befehle gegen
  App 480) und was nicht (ein Spiel bei Steam). Die Prüfung vor dem Upload beginnt mit dem Hinweis, und nach dem
  Start von steamcmd führt ein Knopf zu den GitHub-Issues (Seite `issues` in `ide/electron/services/shell.js`).
- **ST7:** README, `KNOWN_ISSUES.md` (wie „Linux is experimental“), `STEAM_GUIDE.md` und Release-Text sagen es
  ebenso und bitten um Berichte, gerade vom ersten echten Upload. Keine Zusage, die wir nicht geprüft haben.

## Stand ST6 (2026-12-10) — Prüfung und Upload

*Programm › Auf Steam hochladen* prüft das Projekt, baut den Spielordner neu und startet Valves `steamcmd` in
einem eigenen Fenster. Dienst `ide/electron/services/steam-upload.js`, Erweiterung `ide/src/extensions/steam-upload`.

- **Ablauf:** Zuerst kommen die Angaben des Projekts (App-ID, Depots). Fehlt dort etwas, wird nichts gebaut. Fehlt
  `steamcmd`, fragt die IDE nach dem SDK-Ordner (dieselbe Einstellung `steam.sdkPath` wie beim Einrichten). Dann
  entsteht der Spielordner dieses Systems neu (Dialog aus ST5, ohne Schlussmeldung), danach kommt die Prüfung,
  dann Probelauf oder Upload. Der Probelauf steht vorn.
- **Prüfung**, jede Zeile mit Zeichen (✓ • ! ✗) und Grund. ✗ blockiert, ! warnt nur:
  - App-ID fehlt oder ist 480 (✗).
  - `SteamInit` oder `SteamRestart` mit einer anderen Nummer als im Projekt (✗). Gelesen werden auch die
    Include-Dateien, Kommentare und Texte nicht. Ohne Nummer nimmt das Programm die App-ID, die Steam übergibt.
  - Je Depot: Der Spielordner stammt von BLTZNXT (Markierung aus ST5, also ohne Debugger gebaut), das Programm
    liegt darin, keine `steam_appid.txt`, und `steam_api64.dll` bzw. `libsteam_api.so` ist da, wenn das Plugin dabei
    ist. Dateien, die nach dem Erstellen dazukamen (Spielstände eines Probelaufs), blockieren, geänderte warnen,
    fehlende Lizenztexte auch.
  - Icon und Version fehlen: Warnung. Dazu ein Hinweis, ob der Build auf dem Beta-Zweig freigeschaltet wird oder
    erst auf Valves Webseite.
- **Depots:** eines je System. Der Ordner des eigenen Systems wird immer neu gebaut. Den des anderen baut man dort
  und legt ihn daneben (`release/<Programm>-linux`). Liegt er da und stammt er von BLTZNXT, geht er mit; fehlt er,
  ist das nur ein Hinweis. Ein fremder Ordner an seiner Stelle blockiert.
- **Skripte** in `release/steampipe/`, auch ohne IDE benutzbar: `app_build_<App-ID>_preview.vdf` und
  `app_build_<App-ID>_upload.vdf`, dazu `preview.bat` und `upload.bat` (Linux `.sh`) und ein README. Aufgebaut wie
  Valves `simple_app_build.vdf`: ContentRoot ist der Ordner mit den Spielordnern, jedes Depot nimmt sich
  `<Programm>-<System>\*`. `SetLive` steht nur bei einem Beta-Zweig im Upload, nie im Probelauf. steamcmd kennt kein
  Escape: `"` in der Beschreibung wird zu `'`, ein Pfad mit `"` blockiert. Die Medienliste des Spielordners
  übergeht `steampipe/`, dort legt steamcmd seine Protokolle und seinen Cache ab (`output`).
- **Start:** unter Windows über `start` in einem neuen Konsolenfenster, unter Linux im ersten Terminal, das sich
  findet (x-terminal-emulator, gnome-terminal, konsole, xfce4-terminal, xterm). Gibt es keines, nennt die IDE das
  Skript. Der Kontoname kommt aus der Einstellung `steam.account` (nur Buchstaben, Ziffern und `_`), sonst fragt
  das Skript. Nach Passwort und Steam-Guard-Code fragt steamcmd selbst. Am Ende bleibt das Fenster offen und
  nennt den Exit-Code.

**Geprüft:** 13 neue Unit-Tests unter Windows und Linux (WSL), darunter das Startskript mit einem Ersatz für
steamcmd in einem Pfad mit Leerzeichen, `&` und `%`. Das Skript gegen Valves Beispiele aus dem SDK 1.65
(`simple_app_build.vdf`, `app_build_1000.vdf`): Jeder Schlüssel kommt dort vor, die Depots sind gleich aufgebaut
(der Test läuft mit `STEAMWORKS_SDK`). In der versteckten IDE unter Windows der ganze Weg mit echtem Compiler bis
zum Start (`UI_ONLY=Project`). Unter Windows 11 der echte Start über den Dienst, mit `where.exe` als Ersatz für
steamcmd: Das Fenster geht sichtbar auf (mit Windows Terminal als Standard als Tab dort), die Eingabe kommt aus
dem Fenster, und am Ende wartet es auf eine Taste. Endet der Prozess, der startet, sofort danach, geht kein Fenster
auf; vermutlich nimmt Node seine Kindprozesse mit, bevor `start` läuft. Die IDE läuft weiter, für sie gilt das nicht.
**Nicht geprüft:** ein Probelauf oder Upload mit echter App-ID (keine eigene, Frage 5), steamcmd selbst im Fenster,
das Terminal und der Menüpunkt unter Linux.
steamcmd für Linux im SDK ist ein 32-Bit-Programm und braucht die passenden Bibliotheken des Systems.

## Stand ST5 (2026-12-07) — Spielordner

*Programm › Spielordner erstellen* macht aus einem offenen Projekt einen Ordner zum Weitergeben, auch
ohne Steam. Dienst `ide/electron/services/game-folder.js`, Erweiterung `ide/src/extensions/game-folder`.

- **Medienliste:** Abschnitt `game` der Projektdatei (`dir`, `files`), nur vorhanden, wenn etwas
  eingetragen ist. Einträge gelten vom Ordner der Hauptdatei aus, denn dort sucht das Programm bei F5
  seine Dateien: `gfx`, `sounds/*.ogg`, `**/*.png`, `!gfx/roh`. Einträge außerhalb lehnt die IDE ab.
  Die Projektseite zeigt, welche Dateien die Liste findet und welche Einträge ins Leere gehen.
- **Ziel:** `release/<Programm>-windows` bzw. `-linux`, passend zu den Depots je System.
- **Gebaut wird immer ohne Debug**, gleich was im Menü steht, erst in einen Ordner daneben. Erst wenn
  alles da ist, wird getauscht. Nach einem Fehler steht der alte Ordner noch.
- **Ersetzt wird nur ein eigener Ordner.** Daneben liegt `<Ordner>.bltzgame` mit der Liste seiner
  Dateien. Kam etwas dazu (Spielstände eines Probelaufs) oder änderte es sich, nennt der Dialog es, und
  der alte Ordner geht in den Papierkorb. Ein Ordner ohne Markierung wird nie angerührt.
- **Nie hinein:** `.bb`, Sicherungskopien, `.bltzprj`, `.cpp`, `steam_appid.txt`, `.git` und Ähnliches,
  die Plugin-Ordner des Projekts (benutzte Plugins legt blitzcc neben das Programm).
- **Lizenztexte:** `sdk/licenses`, in beiden Paketen. Aus den Quellen der benutzten Fassungen geholt:
  BLTZNXT, SDL3 (mit yuv2rgb und HIDAPI), SDL3_ttf, stb, dr_mp3; unter Windows dazu FreeType, HarfBuzz,
  PlutoSVG, PlutoVG (alle in `SDL3_ttf.dll`), MinGW-Laufzeit und winpthreads. FreeType verlangt einen
  Hinweis, er steht in `licenses/README.txt`. **Wer SDL, SDL_ttf oder die Toolchain aktualisiert, muss die
  Texte mitprüfen.** Lizenzdateien im Ordner eines benutzten Plugins kommen dazu.

**Geprüft:** 16 neue Unit-Tests (Windows und Linux); in der versteckten IDE unter Windows der ganze Weg
mit echtem Compiler; beide Testpakete mit `--verify`. Ein Textprogramm aus dem fertigen Ordner lief unter
Windows und Linux an einem anderen Ort mit leerer Umgebung. Programm und SDL brauchen unter Windows nur
Bibliotheken des Systems. **Nicht geprüft:** ein zweiter Rechner, ein Grafikprogramm aus dem Ordner, ein
Spielordner mit echtem Steam-Plugin, das Menü in der IDE unter Linux. Unter Linux braucht das Spiel
FreeType und HarfBuzz des Systems und eine glibc, die nicht älter ist als die des Baurechners.

## Stand ST4 (2026-12-07) — Steam im Projekt, Plugin 0.6.0

- **Projektdatei:** `"steam": null` wird mit dem ersten Wert zu einem Abschnitt und mit dem letzten wieder zu `null`:
  `{ "appId", "depots": { "windows", "linux" }, "description", "branch" }`, alles als Text. Zahlen von Hand gehen auch,
  fremde Schlüssel bleiben. Eine alte Projektdatei kommt unverändert wieder heraus.
- **Geprüft wird beim Eintragen:** IDs sind Zahlen bis 2147483647, weil eine Blitz-Zahl 32 Bit hat. Der Zweig ist ein
  Wort und nicht `default`, denn den setzt man nur auf Valves Webseite.
- **Projektseite:** die fünf Felder mit Erklärung, darüber ob das Plugin eingerichtet ist, mit Knopf zum Einrichten. Depots,
  Beschreibung und Zweig benutzt erst der Upload (ST6, siehe dort).
- **F5:** Die IDE setzt für jedes gestartete Programm `BLTZNXT_STEAM_APPID` (App-ID des Projekts, sonst 0). Daran
  erkennt das Plugin den Lauf aus der IDE: `SteamRestart` liefert 0, ohne Steam zu fragen, denn Steam würde das
  installierte Spiel starten statt des Programms, an dem man arbeitet. `SteamInit` ohne Nummer nimmt die App-ID des
  Projekts; eine Nummer im Programm geht vor. „Programm erstellen“ setzt nichts, eine `steam_appid.txt` braucht es nicht.

**Geprüft:** Unit-Tests, Projektseite und F5 in der Oberfläche. Das Verhalten des Plugins unter Windows (25/25) und Linux
(23/23) mit einem Ersatz für Valves Bibliothek, der nur sagt, was er gefragt wurde (`tests/steam/start.bb`).

**Nicht geprüft:** `SteamRestart` gegen den echten Client (braucht ein eigenes Spiel bei Steam), `SteamInit` mit der App-ID
aus dem Projekt gegen den echten Client.

## Stand ST3 (2026-12-07) — Einrichten in der IDE

- **Menü „Programm“ > „Steam einrichten...“:** erklärt, was gebraucht wird, öffnet auf Wunsch Valves Download-Seite, fragt
  nach dem SDK-Ordner (der Ordner selbst oder der, in dem `sdk` liegt) und baut das Plugin in `plugins/bltzsteam` von
  BLTZNXT. Der Ordner steht danach in der Einstellung `steam.sdkPath`; beim nächsten Mal genügt ein Knopf.
- **Unbekannter Befehl:** Kennt blitzcc einen Befehl nicht, der im Quelltext des Plugins steht, markiert die IDE die Stelle
  und bietet statt der Fehlermeldung das Einrichten an. Danach baut sie das Programm von selbst neu. Das gilt auch, wenn
  ein älteres Plugin eingerichtet ist. Tippfehler und eigene Funktionen mit „Steam“ im Namen bleiben gewöhnliche Fehler.
  Sind die Meldungsfenster für Fehler abgeschaltet, steht der Hinweis nur in der Ausgabe.
- **Aufbau:** Erweiterung `ide/src/extensions/steam`, Dienst `ide/electron/services/steam.js`. Der Dienst startet nur
  `sdk/steam/build.bat` bzw. `build.sh`, dasselbe Skript wie ohne IDE. Die Pfade gehen über die Umgebung, damit
  Leerzeichen und `&` darin nichts anrichten. Scheitert das Übersetzen, bleibt ein vorhandenes Plugin unberührt.
- **Pakete:** `sdk/steam` (Quelltext und Skripte, einzeln aufgezählt) und die `.bb` aus `samples/steam` sind dabei, dazu ein
  Abschnitt in der README. `--verify` prüft, dass keine Datei von Valve im Paket liegt, und baut mit
  `STEAMWORKS_SDK` das Plugin und ein Beispiel außerhalb des Pakets.

**Geprüft:** Testpakete für Windows und Linux (WSL) mit `--verify`, alles bestanden. Unter Windows der ganze Weg in der
IDE-Oberfläche gegen das frische Paket (`UI_ONLY=Steam`, siehe `ide/test/ui-smoke.js`), dazu das Skript ohne IDE und ein
Programm mit allen Befehlen, gebaut vom Paket und gelaufen ohne Verbindung zu Steam. Unter Linux der Dienst ohne
Oberfläche.

**Nicht geprüft:** ein Beispiel aus dem Paket gegen den echten Steam-Client (das Plugin selbst lief so in ST1 und ST2), der
Dialog unter Linux. Ohne IDE meldet blitzcc weiter nur „unknown function or command“.

## Stand ST2 (2026-12-07) — Plugin 0.5.0: Ranglisten, Statustext, Steam-Hardware

63 Befehle (16 neue). Gebaut und ohne Steam getestet: Windows 20/20, Linux (WSL) 18/18.

- **Ranglisten:** Das Programm nennt nur den Namen der Liste. Das Plugin sucht sie bei Steam, merkt sich den Zugriff
  und stellt dann die eigentliche Frage. `SteamGetScores` (oben, um den Spieler, Freunde) und `SteamSubmitScore`
  kehren sofort zurück, die Antwort kommt als `SteamEventScores` bzw. `SteamEventScoreSent`. Die Einträge
  gehören zum Ereignis: Zwei Anfragen gleichzeitig geraten nicht durcheinander. Wert -1 heißt „Liste gibt es
  nicht“, -2 „keine Antwort“. Anlegen einer Liste per Befehl gibt es nicht, das geschieht bei Valve.
- **Statustext:** `SteamSetPresence` und `SteamClearPresence`. Der Schlüssel `status` erscheint nur unter
  „Spielinfo anzeigen“; eine Zeile in der Freundesliste braucht Texte, die man bei Valve hinterlegt (`steam_display`).
- **Steam-Hardware:** `SteamHardware` nennt das Gerät (Deck, Machine, Frame), `SteamHardwareConfig` die empfohlene
  Grafikstufe. Valve rät für Einstellungen zum zweiten, weil es auch spätere Geräte kennt. Dazu `SteamProton`,
  `SteamBigPicture` und die Bildschirmtastatur (`SteamKeyboard`, `SteamHideKeyboard`, `SteamEventKeyboard`).
- **Beispiele:** `steam480_scores.bb` neu; `steam480.bb` zeigt die Hardware, `steam480_overlay.bb` setzt den Statustext.

**Gegen App 480 gelaufen** (Windows, echter Client): die ersten Plätze und Plätze ab 101 mit Rang, Punkten und
Namen, Zahl der Spieler, unbekannte Liste als -1. „Um den Spieler“ und „Freunde“ antworten mit 0 Einträgen, weil
das Testkonto keinen Eintrag hat und keine Freunde auf der Liste stehen; mit Einträgen sind sie ungeprüft.
Statustext angenommen, Hardware-Abfragen liefern auf dem PC 0.

**Nicht geprüft:** Punkte senden (der Eintrag wäre öffentlich und nicht zu löschen, braucht eine eigene App-ID), was
Freunde vom Statustext sehen, Geräteerkennung und Bildschirmtastatur auf einem Steam Deck.

## Stand ST1 (2026-12-07) — Plugin 0.4.0, Pflichtteil

- **Quelltext in `sdk/steam/`** (vorher `samples/steam/plugin/`), neu geschrieben auf der C-Schnittstelle des
  SDK. 47 Befehle und 6 Ereignisarten; die 18 alten Befehle heißen und arbeiten wie bisher.
- **Bauen:** `build.sh <sdk> [ziel]` und `build.bat`. Ohne Ziel landet das Plugin in `plugins/bltzsteam` von
  BLTZNXT. Beide prüfen vorher, ob das SDK da und mindestens 1.65 ist (erste `v…`-Zeile in `Readme.txt`).
- **Start:** `SteamRestart` (muss vor `SteamInit` stehen, sonst Laufzeitfehler), `SteamUserID$`, `SteamOwned`,
  `SteamDLCInstalled`, `SteamBranch$`, `SteamBuildID`.
- **Statistiken:** Lesen wandelt um (`SteamStat`, `SteamStatFloat#`), `SteamStatType` nennt den Typ. Eine ganze Zahl
  passt auch in eine Kommazahl-Statistik; umgekehrt liefert `SteamSetStatFloat` 0, statt still zu runden.
- **Cloud:** als Datei (`SteamCloudSave`, `SteamCloudLoad`) und als Bank. Laden schreibt erst daneben und tauscht dann
  aus, ein Fehler beschädigt also keinen vorhandenen Spielstand.
- **Neue Ereignisse:** Steam wird beendet, DLC installiert.
- **Beispiele:** `steam480_stats.bb` und `steam480_cloud.bb` dazu; beide räumen hinter sich auf.
- **Tests** `tests/steam/run_steam_tests.sh` (brauchen das SDK, sonst übersprungen): Bauskripte, jeder Befehl ohne
  Steam, Beispiele übersetzen. Windows 16/16, Linux (WSL) 14/14, dort auch `SteamInit` ohne Steam-Client.

**Gegen App 480 gelaufen** (Windows, echter Client, alle vier Beispiele):

| Bereich | Ergebnis |
|---|---|
| Statistiken | beide Typen richtig erkannt, setzen und speichern, Ablehnung eines kleineren Werts und des falschen Typs, `SteamResetStats` |
| Cloud | Datei und Bank hin und zurück, fehlende Datei liefert 0, danach wieder leer |
| Errungenschaften | Titel und Beschreibung, freischalten (Ereignisse 4 und 3), zurücknehmen |
| Overlay | im BLTZNXT-Fenster aktiv, per Befehl geöffnet, Ereignis kommt an |
| Start | Sprache, Besitz, Zweig und Build-Nummer (leer und 0, weil nicht über Steam gestartet) |

**Nicht gegen Steam geprüft:** `SteamRestart`, `SteamAchievementProgress`, `SteamOverlayWeb`, `SteamOverlayStore`,
`SteamDLCInstalled` sowie die Ereignisse „Steam wird beendet“ und „DLC installiert“.

**Offen:** Neustart über Steam (siehe unten). Beim Entwickeln stört
`SteamRestart`, weil es das installierte Spiel startet: Die IDE muss das bei F5 verhindern (ST4).

## Stand ST0 (2026-12-07) — Probelauf gegen App 480

Werkzeuge in `build/steam_probe/` (nicht versioniert): `probe.cpp` über die C++-Schnittstelle des SDK,
`flat.cpp` über die C-Schnittstelle. Windows, SDK 1.65, echter Steam-Client.

| Bereich | Ergebnis |
|---|---|
| Statistiken | gehen: drei ganze Zahlen (`NumGames`, `NumWins`, `NumLosses`), drei Kommazahlen (`FeetTraveled`, `MaxFeetTraveled`, `AverageSpeed`). Setzen und Speichern bestätigt, der Wert steht auch im nächsten Prozess |
| Cloud | geht: schreiben, lesen, löschen. Die Test-App erlaubt nur **4096 Byte**, größere Speicherstände lassen sich mit ihr nicht prüfen |
| Ranglisten | finden und lesen geht (`Quickest Win`, `Feet Traveled`), ein unbekannter Name wird gemeldet. Eintragen nicht geprüft: öffentlich und nicht zu löschen |
| Rich Presence | Setzen wird angenommen; was Freunde sehen, ist nicht geprüft |
| Steam-Hardware | Abfrage liefert 0 auf dem PC; auf einem Deck nicht geprüft |

**Das Plugin muss die C-Schnittstelle benutzen (`steam_api_flat.h`).** Mit MinGW treffen manche Aufrufe
der C++-Schnittstelle die falsche Funktion: `GetStat` und `SetStat` für ganze Zahlen und Kommazahlen sind
vertauscht (GCC und der Microsoft-Compiler ordnen überladene virtuelle Funktionen verschieden an). Dazu
lieferte `RequestUserStats` mit der eigenen Steam-ID „ungültiger Parameter“, und `GetUserStat` stürzte ab.
Es gibt dabei keinen Compilerfehler. Über die C-Schnittstelle stimmt alles. `bltzsteam` 0.3.0 benutzt die
C++-Schnittstelle, bisher nur mit Funktionen, die nicht betroffen sind; ST1 stellt es ganz um.

**Statistiken lassen sich nicht immer zurücksetzen.** `NumGames` ließ sich von 0 auf 1 setzen, aber nicht
zurück (`SetStat` lehnt ab, vermutlich als „nur steigend“ angelegt). Für die Befehle heißt das: Das
Setzen liefert 1 oder 0, und die Anleitung erklärt die Ablehnung. Zurück auf 0 geht für Tests nur alles
zusammen mit `ResetAllStats`.

**Offen:** ob die App-ID als Umgebungsvariable den Neustart über Steam abschaltet (ST1).

## Ziele (Nutzer 2026-12-02)

1. Nutzer verwenden Steamworks in **ihren eigenen Spielen**.
2. BLTZNXT **hilft beim Veröffentlichen** auf Steam, vom Release-Bau bis zum Upload.

Im README versprochen: Errungenschaften, Statistiken, Cloud-Speicherstände, Overlay, Hilfe vom
Release-Bau bis zum Upload. Alles Weitere ist Zugabe.

## Was schon da ist

- Plugin `bltzsteam` 0.3.0 (`samples/steam/`): 18 Befehle für Start, Nutzer, Sprache, Overlay,
  Errungenschaften und Ereignisse. Unter Windows gegen Valves Test-App 480 geprüft.
- ABI 1 ist eingefroren. Was Steam braucht (Rückrufe je Bild, Konstanten, `ship_files`, Bänke,
  Handles), ist vorhanden. **Nach heutigem Stand braucht Steam keine ABI-Änderung.**
- Die Projektdatei hat einen leeren Schlüssel `steam`, die Projektseite einen Platzhalter.

## Was Valve erlaubt

Aus dem [SDK Access Agreement](https://partner.steamgames.com/documentation/sdk_access_agreement)
(gelesen 2026-12-07; unsere Lesart, keine Rechtsberatung):

| Punkt | Folge für BLTZNXT |
|---|---|
| 1.1 (a): Das SDK darf man lokal benutzen, um die eigene Software zu entwickeln | Header, `.lib` und `steamcmd` kommen weder ins Repo noch ins Paket |
| 1.1 (b): `redistributable_bin` darf **zusammen mit der eigenen Software** weitergegeben werden | Ein Spiel darf `steam_api64.dll` mitbringen. Ob ein Entwicklungswerkzeug das auch darf, sagt der Text nicht klar |
| 2.3: keine Marken, kein Anschein einer Partnerschaft | kein Steam-Logo in Themenbild, Website oder IDE; der Name nur beschreibend |
| 2.4: Steam nur über die API des SDK ansprechen, nichts nachbauen | kein eigener Ersatz für `steam_api`, Upload nur über Valves `steamcmd` |

Zu offenem Quelltext sagt
[Valve](https://partner.steamgames.com/doc/sdk/uploading/distributing_opensource): Freie Lizenzen wie
MIT und BSD vertragen sich mit dem SDK, Copyleft wie die GPL ist problematisch.

### Befund: BLTZNXT hat keine Lizenz (behoben 2026-12-07)

Im Repo liegt keine Lizenzdatei, und GitHub zeigt keine an. Unter zlib stehen nur
`bltznxt_plugin.h` und die Vorlage. Das Readme im Paket verweist für BLTZNXT selbst auf das Repo, wo
nichts steht. Jedes gebaute Programm enthält aber die Laufzeit von BLTZNXT. Wer
auf Steam veröffentlicht, versichert Valve, dass er **alle nötigen Rechte** hat. Ohne Lizenz für die
Laufzeit kann er das streng genommen nicht. Das muss vor dem Steam-Update geklärt sein (Frage 1).

**Erledigt:** `LICENSE` (zlib, „Farbfinsternis“) gilt für Compiler, Laufzeit, IDE, Plugin-Schnittstelle
und Dokumentation. Ausgenommen sind die Fremdbibliotheken, die Medien der Beispielspiele (der Soundtrack
von Blox'n'Balls gehört nicht unter eine freie Lizenz, nur weil er mitgeliefert wird) und die Logos. Steht
im README und in beiden Paket-Readmes. Gebaute Spiele müssen BLTZNXT nicht nennen. Dabei gefunden:
nlohmann/json (MIT, nur im Compiler) fehlte in README und Paketen, jetzt dabei. Veröffentlicht ist die
Lizenz, sobald sie auf GitHub liegt.

Dazu gehört, was ein Spiel an fremden Lizenztexten mitgeben muss (SDL3, SDL3_ttf, MinGW-Laufzeit).
Der Spielordner aus ST5 soll sie selbst mitbringen.

## Entwurf 1: Steam im eigenen Spiel

### Einrichten: BLTZNXT baut das Plugin mit dem SDK des Nutzers

Das Paket bringt nur **unseren Quelltext** von `bltzsteam` mit. Der Nutzer lädt das SDK selbst bei
Valve und stimmt dabei Valves Bedingungen zu. In der IDE wählt er einmal den SDK-Ordner. Die IDE baut
das Plugin dann mit der mitgelieferten Toolchain, kopiert `steam_api` dazu und ruft
`blitzcc -plugin-check --write`.

- **Geprüft 2026-12-07** mit dem veröffentlichten Windows-Paket 0.10.0: Bau in 3,9 s, `-plugin-check`
  OK, das Beispielprogramm übersetzt. Dafür war keine Änderung an blitzcc oder der Toolchain nötig.
- Header und DLL stammen immer aus **demselben SDK**. Steam versieht seine Schnittstellen mit
  Versionsnummern, ein fertig gebautes Plugin passt deshalb nur zu SDKs, die diese Versionen kennen.
- Das SDK braucht man zum Veröffentlichen ohnehin, denn `steamcmd` steckt darin.
- **Mindestversion des SDK:** Valve ändert die Schnittstelle. Im SDK 1.65 heißt die Abfrage für das Deck
  `IsRunningOnSteamHardware` / `GetSteamHardwareDefaultConfig` (auch für Steam Machine), die alte
  `IsSteamRunningOnSteamDeck` gibt es nicht mehr. Entwickelt wird gegen 1.65. Das Einrichten prüft die
  Version vorher und nennt die nötige, statt Compilerfehler zu zeigen.
- **Nachteil:** Vor dem Einrichten kennt der Compiler die `Steam…`-Befehle nicht und meldet „unknown
  function or command“. Die Meldung soll auf das Einrichten hinweisen.

**Verworfen (Rückfallweg):** das fertige Plugin ausliefern und nur die DLL nachreichen. Auch das geht
heute schon. Ohne DLL sind die Befehle bekannt, erst der Bau scheitert. Eine andere DLL-Version
braucht ein neues `--write`. Es hängt aber an einer Lizenzfrage mehr und an einer festen SDK-Version.

### Befehle

Grundsätze aus PL5: Ohne Steam liefert jeder Befehl 0 oder "", und das Programm läuft weiter. Rückrufe
werden Ereignisse (`SteamNextEvent`). Was dauert, liefert sofort 1 oder 0, das Ergebnis kommt als
Ereignis. **Steam-IDs haben 64 Bit**, eine Blitz-Zahl hat 32. IDs von Nutzern und Lobbys gehen deshalb
als String durch das Programm.

| Gruppe | Inhalt | Umfang |
|---|---|---|
| Start | `SteamInit`, Fehlertext; neu: Neustart über Steam (`SteamAPI_RestartAppIfNecessary`), Besitz, DLC, Beta-Zweig | Pflicht |
| Errungenschaften | vorhanden; neu: Anzeigename, Beschreibung, Fortschritt | Pflicht |
| Statistiken | Zahl und Kommazahl lesen und setzen, speichern, alles zurücksetzen (nur Test) | Pflicht |
| Cloud | Datei schreiben, lesen, löschen, auflisten, freier Platz; als Datei und als Bank | Pflicht |
| Overlay | vorhanden; neu: Webseite und Store-Seite öffnen | Pflicht |
| Ranglisten | finden, Punkte senden, Einträge abholen (oben, um den Spieler, Freunde) | Vorschlag: dabei |
| Anzeige bei Freunden | Rich Presence | Vorschlag: dabei |
| Steam Deck | Abfrage nach Steam-Hardware (Deck, Machine), Bildschirmtastatur | Vorschlag: dabei |
| Lobbys und Netzwerk | Lobbys, Einladungen, Nachrichten über Valves Relais | Vorschlag: später |
| Steam Input, Workshop, Inventar, Käufe | | nicht in diesem Update |

Speicherstände gehen auch **ganz ohne Befehle**: Mit Auto-Cloud trägt man die Pfade bei Valve ein. Die
Anleitung nennt diesen Weg zuerst.

**Reihenfolge beim Start:** Der Neustart über Steam muss *vor* dem Setzen der App-ID kommen. PL5 setzt
die ID als Umgebungsvariable, und Valve beschreibt, dass eine vorgegebene App-ID (`steam_appid.txt`) die Prüfung abschaltet. Für
die Variable ist das noch zu messen (ST1).

## Entwurf 2: Veröffentlichen

### Der Spielordner

„Programm erstellen“ legt heute EXE und DLLs in den Projektordner, neben Quelltexte und Rohdaten.
Hochladen will man einen sauberen Ordner. Neu in der IDE, **auch ohne Steam nützlich** (itch.io, ZIP an
Freunde): *Programm › Spielordner erstellen*.

- Er enthält EXE, SDL, benutzte Plugins samt Zusatzdateien, Medien und Lizenztexte.
- Die Medien stehen als Liste in der Projektdatei (Ordner und Muster), mit Vorschau. Aus dem Quelltext
  raten geht nicht zuverlässig, weil Dateinamen oft zusammengesetzt werden.
- Nie hinein kommen `.bb`, `.bltzprj`, `.cpp`, Debug-Bauten und `steam_appid.txt`.
- Die IDE leert nur einen Ordner, den sie selbst angelegt hat (Markierungsdatei daneben).

### Hochladen

- Neuer Abschnitt `steam` im Projekt: App-ID, Depot je System, Beschreibung, optional Beta-Zweig.
- Die IDE schreibt daraus das Skript für Valves SteamPipe und startet `steamcmd` **in einem sichtbaren
  Konsolenfenster**. Passwort und Steam-Guard-Code gibt der Nutzer dort ein. **BLTZNXT sieht, speichert
  und übergibt nie ein Passwort**, es merkt sich höchstens den Kontonamen.
- Zuerst wird ein Probelauf angeboten (`"Preview" "1"`, lädt nichts hoch).
- Freischalten für alle (Zweig `default`) geht laut Valve nur auf der Webseite. Ein Klick in der IDE kann
  also kein Spiel versehentlich veröffentlichen.

### Prüfung und Anleitung

- **Prüfung vor dem Upload**, jede Zeile mit Grund: kein Debug-Bau, keine `steam_appid.txt`, App-ID ist
  nicht 480, App-ID in Projekt und Programm gleich (soweit als Zahl lesbar), `steam_api` dabei, Icon und
  Version gesetzt.
- **Anleitung `STEAM_GUIDE.md`** (englisch): Konto, Gebühr (100 USD je Spiel), SDK einrichten, erste
  Errungenschaft, Cloud, Spielordner, Upload, Fristen. Die Store-Seite muss mindestens zwei Wochen als
  „Coming Soon“ stehen, und Valve prüft Seite und Build vorher. Zahlen mit Datum und Link, weil Valve
  sie ändern kann.

## Was wir prüfen können und was nicht

| Prüfung | Möglich |
|---|---|
| Befehle gegen App 480 unter Windows | ja, mit dem Steam-Client des Nutzers. Errungenschaften danach zurücknehmen, Statistiken nur alle zusammen; Läufe ankündigen, denn sie ändern sein Konto in Spacewar und zeigen Fenster |
| Programm ohne Steam, ohne DLL | ja, automatisch in der Suite |
| Cloud und Ranglisten gegen App 480 | Cloud ja, bis 4096 Byte; Ranglisten nur lesen (siehe „Stand ST0“) |
| Spielordner, Skript, Prüfung | ja, mit Unit-Tests und UI-Test |
| Echter Upload, Neustart über Steam, Auto-Cloud | nur mit **eigener App-ID** (Frage 5) |
| Linux mit echtem Steam-Client, Steam Deck | derzeit nicht (WSL hat keinen Client), auf Rückmeldungen angewiesen |

## Arbeitspakete

| Paket | Inhalt | Fertig, wenn |
|---|---|---|
| ST0 | Vorklärung: Lizenz von BLTZNXT; Cloud, Statistiken und Ranglisten gegen App 480 ausprobieren | Entscheidungen stehen, Tabelle oben ohne „zu klären“ |
| ST1 | Plugin, Pflichtteil: Start mit Neustart, Statistiken, Cloud, Errungenschaften vollständig; Quelltext aus `samples/` an einen festen Platz | Beispielprogramm je Gruppe, Lauf mit und ohne Steam |
| ST2 | Ranglisten, Rich Presence, Deck-Abfrage | wie ST1 |
| ST3 | Einrichten in der IDE: SDK-Ordner wählen, Plugin bauen, Hinweis bei unbekannten `Steam…`-Befehlen; Skript für Nutzer ohne IDE | frisches Paket plus SDK ergibt ein laufendes Beispiel |
| ST4 | Abschnitt `steam` in Projektdatei und Projektseite | Test: alte Projektdateien bleiben gleich |
| ST5 | Spielordner mit Medienliste und Lizenztexten | Ordner läuft auf einem Rechner ohne BLTZNXT |
| ST6 | Prüfung, SteamPipe-Skript, Start von `steamcmd` | Probelauf mit echter App-ID, sonst Skript gegen Valves Beispiel verglichen |
| ST7 | Anleitung, KNOWN_ISSUES, Pakete, Release | wie bei 0.10.0 |

ST1/ST2 und ST4/ST5 hängen nicht voneinander ab. Der Spielordner (ST5) ist auch ohne Steam ein Gewinn.

## Fragenkatalog

**Alle Empfehlungen übernommen (Nutzer 2026-12-07).**

1. **Unter welcher Lizenz steht BLTZNXT?** Nutzer müssen ihre Spiele verkaufen dürfen.
   *Empfehlung: zlib für das ganze Projekt*, wie Blitz3D, SDL3 und die Plugin-Vorlage. Rechteinhaber
   „Farbfinsternis“, kein Klarname. Wer den Compiler nicht freigeben will, gibt nur die Laufzeit frei
   (zlib für alles, was in Programmen landet). Nicht empfohlen: GPL oder LGPL.
2. **Wie kommt das Plugin zum Nutzer?** *Empfehlung: als unser Quelltext, gebaut beim Einrichten mit
   seinem SDK* (oben). Alternative: fertig gebaut, er reicht nur die DLL nach.
3. **Umfang der Befehle?** *Empfehlung: Pflichtteil plus Ranglisten, Rich Presence und
   Deck-Abfrage.* Lobbys und Relais als eigenes, späteres Paket: Sie brauchen Tests mit zwei Konten,
   und das Network-Update hat gezeigt, wie schwer solche Tests zu planen sind.
4. **Wie weit geht die Hilfe beim Upload?** *Empfehlung: Spielordner, Prüfung, Skript und Start von
   `steamcmd` in einem sichtbaren Fenster.* BLTZNXT fasst nie ein Passwort an. Alternative: nur Ordner
   und Skript, der Nutzer startet selbst.
5. **Gibt es eine eigene App-ID für den echten Test?** Sie kostet 100 USD je Spiel und verlangt eine
   Anmeldung bei Valve mit echten Personendaten. *Empfehlung: nein, nicht für dieses Update.* Wir testen
   mit App 480 und sagen offen, dass der Upload nicht mit einem echten Spiel geprüft ist. Besser wäre
   ein Tester, der schon eine App-ID hat.
6. **Gibt es den Spielordner auch ohne Steam?** *Empfehlung: ja*, als normaler Menüpunkt für jedes
   Projekt.
