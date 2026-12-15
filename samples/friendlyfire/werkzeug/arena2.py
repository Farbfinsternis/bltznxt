#!/usr/bin/env python3
"""Zweite Karte fuer Friendly Fire: "Arena 2", zwei Ebenen.

Gebaut nach denselben Regeln wie arena.py (FRIENDLY_FIRE.md, "Die Karte in
Blender") und mit demselben Atlas arena.png; die Flaechen erzeugt
arena.arena_mesh(), hier steht nur der andere Aufbau. Neu sind mehrere
Startpunkte (spawn, spawn.001 ...) fuer den Mehrspieler, jeder mit Blick zur
Mitte.

Masse in Metern, Blitz-Koordinaten (y oben, z nach vorn):

    Boden          40 x 40, Waende ringsum 6 hoch
    Galerie Nord   z 12..20, ganze Breite, Oberkante 3
    Galerie Sued   z -20..-12, ganze Breite, Oberkante 3
    Rampe Nord     x -12..-4 (y 0 -> 3), z 8..12, dann Absatz x -4..0 an der Nordgalerie
    Rampe Sued     x 4..12 (y 0 -> 3), z -12..-8, dann Absatz x 12..16 an der Suedgalerie
    Podest Ost     x 14..20, z -3..3, Oberkante 1.5
    Block West     x -12..-9, z -2..2, 1.5 hoch
    Kisten         zwei 1-m-Kisten als Deckung in der Senke
    Turm           Mitte, 2 x 2, 5.5 hoch: grosse Gesundheit oben,
                   nur mit einem Rocket-Jump von einer Galerie zu erreichen
    spawn          acht Startpunkte: Senke, Galerien, Podest

Aufruf aus dem Projektwurzelverzeichnis:

    python samples/friendlyfire/werkzeug/arena2.py
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import arena                                                        # Flaechen und Atlas
from glb import box, mesh, pos, quat, wedge, write

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "daten", "arena2.glb")

GRAU, BRAUN, BLAU, GRUEN, ROT, GELB = (
    arena.GRAU, arena.BRAUN, arena.BLAU, arena.GRUEN, arena.ROT, arena.GELB)

# Die Farben bestimmen in arena_mesh(), wie ein Koerper verkleidet wird:
# BRAUN Aussenwand, BLAU Plattform, GRUEN Rampe (steigt nach +x), ROT Saeule, GELB Kiste.
SOLIDS = [
    (box(-20, -1, -20, 20, 0, 20), GRAU),                          # Boden
    (box(-21, 0, 20, 21, 6, 21), BRAUN), (box(-21, 0, -21, 21, 6, -20), BRAUN),
    (box(20, 0, -20, 21, 6, 20), BRAUN), (box(-21, 0, -20, -20, 6, 20), BRAUN),
    (box(-20, 0, 12, 20, 3, 20), BLAU),                            # Galerie Nord
    (box(-20, 0, -20, 20, 3, -12), BLAU),                          # Galerie Sued
    (wedge(-12, -4, 8, 12, 3), GRUEN),                             # Rampe Nord
    (wedge(4, 12, -12, -8, 3), GRUEN),                             # Rampe Sued
    (box(-4, 0, 8, 0, 3, 12), BLAU),                               # Absatz Nord
    (box(12, 0, -12, 16, 3, -8), BLAU),                            # Absatz Sued
    (box(14, 0, -3, 20, 1.5, 3), BLAU),                            # Podest Ost
    (box(-12, 0, -2, -9, 1.5, 2), GELB),                           # Block West
    (box(-5, 0, 3, -3, 1, 5), GELB), (box(3, 0, -6, 5, 1, -4), GELB),  # Kisten
    (box(-1, 0, -1, 1, 5.5, 1), ROT),                              # Turm
]

# Startpunkte (Blitz-Koordinaten, Fusspunkt). Der erste ist "spawn" fuer den Einzelspieler.
SPAWNS = [(0, 0, -9), (0, 0, 9), (-16, 3, 16), (16, 3, 16),
          (-16, 3, -16), (16, 3, -16), (-17, 0, 0), (17, 1.5, 0)]

ZIELE = [(0, 7.0, 0), (-10, 5.0, 16), (10, 5.0, -16), (17, 3.0, 0), (-17, 2.0, 0), (0, 1.4, 10)]

ITEMS = [
    ("weapon_rl", (0, 3.5, 16)), ("weapon_rail", (0, 3.5, -16)),
    ("ammo_mg", (-17, 0.5, -8)), ("ammo_rl", (17, 2.0, 2)), ("ammo_rail", (-8, 3.5, 17)),
    ("armor_25", (-10.5, 2.0, 0)), ("armor_50", (12, 3.5, -17)), ("armor_100", (-17, 0.5, 8)),
    ("health_25", (8, 0.5, 6)), ("health_50", (-6, 0.5, -6)), ("health_100", (0, 6.0, 0)),
]


def blick_zur_mitte(x, z):
    """Gier in Grad (wie Blitz' EntityYaw): 0 blickt nach +z, positiv dreht nach links.
    Fuer glb.quat() um die y-Achse muss das Vorzeichen umgedreht werden - nachgemessen
    mit tests/test_friendlyfire_karte2.bb (EntityYaw der geladenen Startpunkte)."""
    return math.degrees(math.atan2(x, -z)) if (x or z) else 0.0


def main():
    arena.SOLIDS = SOLIDS                                           # arena_mesh() liest SOLIDS
    nodes = [{"name": "arena2", "mesh": 0}, {"name": "arena2-col", "mesh": 1}]
    for i, (x, y, z) in enumerate(SPAWNS):
        nodes.append({"name": "spawn" if i == 0 else "spawn.%03d" % i,
                      "translation": pos(x, y, z), "rotation": quat(0, 1, 0, -blick_zur_mitte(x, z))})
    for i, (x, y, z) in enumerate(ZIELE):
        nodes.append({"name": "ziel" if i == 0 else "ziel.%03d" % i, "translation": pos(x, y, z)})
    for name, (x, y, z) in ITEMS:
        nodes.append({"name": name, "translation": pos(x, y, z)})
    with open(os.path.join(HERE, "arena.png"), "rb") as atlas:
        write(OUT, nodes, [arena.arena_mesh(), mesh(SOLIDS, False)],
              "BLTZNXT samples/friendlyfire/werkzeug/arena2.py", texture=atlas.read())
    print("%s: %d Kollisionsdreiecke, %d Startpunkte"
          % (os.path.normpath(OUT), len(mesh(SOLIDS, False)[3]) // 3, len(SPAWNS)))


if __name__ == "__main__":
    main()
