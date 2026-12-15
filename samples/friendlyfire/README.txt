FRIENDLY FIRE
==========

Ein kleiner Arena-Shooter im Stil von Quake III - geschrieben als ganz
gewöhnliches Blitz3D-Programm und übersetzt mit BLTZNXT, einem modernen
Nachbau von Blitz3D: https://github.com/Farbfinsternis/bltznxt

Zwei Arenen, drei Waffen (MG, Raketenwerfer, Railgun), Munition, Rüstung und
Gesundheit, Zielscheiben, 3D-Klang.


Starten
-------

friendlyfire.exe starten. Die exe ist nicht signiert; Windows meldet sich
deshalb beim ersten Start ("Der Computer wurde durch Windows geschützt"):
"Weitere Informationen" -> "Trotzdem ausführen".

Voraussetzungen: Windows 64 Bit, eine Grafikkarte mit OpenGL 3.3.


Lokales Netz und direkte IP
---------------------------

Der Host stellt Karte, Namen und UDP-Port (Vorgabe 27960) ein und wählt
"Mehrspieler: Spiel eroeffnen". Bis zu sieben Gäste geben unter Host-Adresse
die IPv4-Adresse oder den Rechnernamen des Hosts und denselben Port ein.
Mit "Mehrspieler: Spiel beitreten" laden sie die Karte des Hosts. Für einen
Test auf demselben Rechner ist die Adresse 127.0.0.1. Alle benötigen dieselbe
Spielversion und dieselben Kartendateien. Für ein vertrautes LAN gedacht,
ohne Vermittlungsdienst oder automatische Routerfreigaben.

Im Netzspiel ersetzen die anderen Spieler die Zielscheiben. Oben rechts
stehen Namen und Punkte. Nach zwei Sekunden steigt man wieder ein. Esc
trennt die Verbindung. Verlässt der Host die Runde, endet sie für alle.
Im Einzelspiel kann man über das Menü weiterspielen.


Steuerung
---------

Klick ins Fenster     Maus fangen (Tab gibt sie wieder frei)
Maus                  umsehen
W A S D / Pfeile      laufen
Leertaste             springen
linke Maustaste       feuern
1 2 3 / Mausrad       Waffe wählen
F1                    Anzeige ein/aus
Esc                   zurück zum Menü (im Netzspiel Runde verlassen)

Rocket-Jump: nach unten schauen, springen und im selben Moment feuern.
Die große Gesundheit liegt oben auf der Säule.


Herkunft
--------

Raketenwerfer: Modell von GPT-6 Astra, in Blender gebaut.
Modelle von MG, Railgun, Zielscheiben und Items: Kenney (www.kenney.nl),
Creative Commons Zero (CC0) - Blaster Kit, Mini Dungeon, Platformer Kit.
Arena und Klänge: Platzhalter, vom Programm bzw. per Skript erzeugt.

Verwendete Bibliotheken:
  SDL3, SDL3_ttf     zlib-Lizenz, www.libsdl.org
  FreeType           Portions of this software are copyright
                     (c) The FreeType Project (www.freetype.org).
                     All rights reserved.
  HarfBuzz           MIT-Lizenz, github.com/harfbuzz/harfbuzz
  plutosvg           MIT-Lizenz, github.com/sammycage/plutosvg

Die Lizenztexte stehen in LIZENZEN.txt.
