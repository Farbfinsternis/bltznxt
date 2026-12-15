#!/usr/bin/env python3
"""Texturierte Arena fuer das Friendly-Fire-Spiel.

Bis es eine Karte aus Blender gibt, steht hier eine kleine Arena, gebaut nach
denselben Regeln (FRIENDLY_FIRE.md, "Die Karte in Blender"): eine .glb, alles
Wissen steckt in den Objektnamen.

    arena       sichtbare Geometrie, kollidiert nicht
    arena-col   dieselben Koerper als Kollisionsgeometrie (unsichtbar)
    spawn       leeres Objekt: Startpunkt, Blick nach Blitz +z
    ziel        leere Objekte: dort schweben Zielscheiben (Schritt 4)
    weapon_... ammo_... armor_... health_...
                leere Objekte: Items (Schritt 7), Name nach FRIENDLY_FIRE.md

Masse in Metern, 1 Einheit = 1 m. Angaben unten in Blitz-Koordinaten (y oben,
z nach vorn); geschrieben wird glTF (z gespiegelt), der Lader spiegelt zurueck.

    Boden        40 x 40, Oberkante y = 0
    Waende       ringsum, 6 hoch
    Plattform A  x 8..14, z 8..14, Oberkante 2 - erreichbar ueber die Rampe
    Rampe        x 2..8 (y 0 -> 2), z 9..13 - 18 Grad
    Plattform B  x -14..-8, z 8..14, Oberkante 1.5 - ueber die Treppe
    Treppe       6 Stufen zu 0.25 m, je 0.5 m tief, x -5 .. -8
    Block        x -10..-7, z -10..-7, 1 m hoch - zum Draufspringen
    Saeule       x -1..1, z -1..1 um (0, -8) verschoben, 6 hoch
    spawn        (0, 0, -15)
    ziel         Mitte, ueber Plattform A und B, ueber dem Block, rechts,
                 und hoch vor der Nordwand
    Items        Raketenwerfer auf Plattform A, Railgun auf Plattform B,
                 Munition in drei Ecken, Ruestung auf dem Block, rechts
                 hinten und vor der Nordwand, Gesundheit links und rechts -
                 und die grosse Gesundheit oben auf der Saeule, nur mit
                 einem Rocket-Jump zu erreichen

Aufruf aus dem Projektwurzelverzeichnis:

    python samples/friendlyfire/werkzeug/arena.py

Der Atlas arena.png (1254 x 1254 Pixel) wird in die GLB eingebettet.
"""

import math
import os

from glb import box, cross, linear, mesh, pos, quat, sub, wedge, write

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "daten", "arena.glb")


# Koerper: (Flaechen, Farbe)
GRAU, BRAUN, BLAU, GRUEN, ORANGE, ROT, GELB = (
    (0.55, 0.55, 0.55), (0.45, 0.33, 0.22), (0.25, 0.35, 0.70), (0.30, 0.60, 0.30),
    (0.85, 0.50, 0.15), (0.70, 0.20, 0.20), (0.80, 0.75, 0.25))
SOLIDS = [
    (box(-20, -1, -20, 20, 0, 20), GRAU),                          # Boden
    (box(-21, 0, 20, 21, 6, 21), BRAUN), (box(-21, 0, -21, 21, 6, -20), BRAUN),
    (box(20, 0, -20, 21, 6, 20), BRAUN), (box(-21, 0, -20, -20, 6, 20), BRAUN),
    (box(8, 0, 8, 14, 2, 14), BLAU),                               # Plattform A
    (wedge(2, 8, 9, 13, 2), GRUEN),                                # Rampe
    (box(-14, 0, 8, -8, 1.5, 14), BLAU),                           # Plattform B
    (box(-10, 0, -10, -7, 1, -7), GELB),                           # Block
    (box(-1, 0, -9, 1, 6, -7), ROT),                               # Saeule
]
for i in range(6):                                                  # Treppe
    SOLIDS.append((box(-5 - 0.5 * (i + 1), 0, 9, -5 - 0.5 * i, 0.25 * (i + 1), 13), ORANGE))

# Weitere Startpunkte fuer den Mehrspieler (Blitz-Koordinaten, Fusspunkt), als
# spawn.001 ... gespeichert, jeder mit Blick zur Mitte. Der erste Startpunkt
# "spawn" (0, 0, -15) bleibt der des Einzelspielers.
SPAWNS = [(15, 0, -15), (-15, 0, -12), (16, 0, 0), (-16, 0, -5),
          (12.5, 2, 13), (-11, 1.5, 12.5), (0, 0, 12)]

# Zielscheiben (Blitz-Koordinaten, Mitte der Scheibe)
ZIELE = [(0, 1.4, 0), (11, 3.4, 11), (-11, 2.9, 11), (-8.5, 2.4, -8.5), (12, 1.4, -10), (0, 4.5, 17)]

# Items (Blitz-Koordinaten, Mitte des Items, etwa einen halben Meter ueber dem Boden)
ITEMS = [
    ("weapon_rl", (11, 2.5, 10)), ("weapon_rail", (-11, 2.0, 10)),
    ("ammo_mg", (-17, 0.5, -17)), ("ammo_rl", (17, 0.5, -5)), ("ammo_rail", (-17, 0.5, 2)),
    ("armor_25", (-8.5, 1.5, -8.5)), ("armor_50", (17, 0.5, 17)), ("armor_100", (0, 0.5, 18)),
    ("health_25", (-6, 0.5, -17)), ("health_50", (17, 0.5, 4)), ("health_100", (0, 6.5, -8)),
]


# Ausschnitte im KI-generierten Atlas arena.png, in Pixeln. Ein kleiner
# Rand verhindert, dass die bilineare Filterung Nachbarfelder einmischt.
BODEN = (6, 6, 620, 618)
WAND = (630, 2, 1252, 625)
PFEILER = (2, 628, 625, 1251)
BLECH = (630, 630, 1252, 1251)
STUFE = (630, 630, 1252, 790)


def arena_mesh():
    """Sichtbare Flaechen in Blitz-Koordinaten, unabhaengig vom Kollisionsnetz."""
    pos, nrm, col, idx, uv = [], [], [], [], []

    def panel(points, rect, light, tint=(1, 1, 1)):
        # Ecken von links oben im Uhrzeigersinn, von der Sichtseite aus.
        a, b, c, d = points
        normal = cross(sub(b, a), sub(c if a == d else d, a))
        length = sum(v*v for v in normal) ** 0.5
        nx, ny, nz = (v / length for v in normal)
        base = len(pos)
        left, top, right, bottom = rect
        for (x, y, z), (u, v), k in zip(points, [(left, top), (right, top),
                                                (right, bottom), (left, bottom)], light):
            pos.append((x, y, -z))
            nrm.append((nx, ny, -nz))
            col.append(linear(tuple(k*t for t in tint)) + (1.0,))
            uv.append((u / 1254, v / 1254))
        if b != c:
            idx.extend((base, base+2, base+1))
        if a != d:
            idx.extend((base, base+3, base+2))

    # Boden mit weichen Kontaktschatten an Waenden und Aufbauten.
    bounds = []
    for faces, _ in SOLIDS[1:]:
        xs, _, zs = zip(*(p for face in faces for p in face))
        bounds.append((min(xs), max(xs), min(zs), max(zs)))

    def shade(x, z):
        dist = min(max(x0-x, x-x1, z0-z, z-z1, 0) for x0, x1, z0, z1 in bounds)
        return 1 - 0.46 * max(0, 1 - dist / 1.6)**2

    du, dv = (BODEN[2]-BODEN[0])/4, (BODEN[3]-BODEN[1])/4
    for x in range(-20, 20):
        for z in range(-20, 20):
            points = [(x, 0, z+1), (x+1, 0, z+1), (x+1, 0, z), (x, 0, z)]
            u, v = BODEN[0] + (x % 4)*du, BODEN[1] + (3 - z % 4)*dv
            panel(points, (u, v, u+du, v+dv), [shade(i, j) for i, _, j in points],
                  (0.86, 0.94, 1))

    for faces, kind in SOLIDS[1:]:
        xs, ys, zs = zip(*(p for face in faces for p in face))
        x0, x1, z0, z1, h = min(xs), max(xs), min(zs), max(zs), max(ys)
        # Oberseiten. Auf der Rampe und Treppe liegt der Streifen quer zum Weg.
        if kind in (GRUEN, ORANGE):
            high, low = (x1, x0) if kind == GRUEN else (x0, x1)
            near, far = (z1, z0) if kind == GRUEN else (z0, z1)
            for i in range(2):
                a, b = near + i*(far-near)/2, near + (i+1)*(far-near)/2
                y = 0 if kind == GRUEN else h
                panel([(high, h, a), (high, h, b), (low, y, b), (low, y, a)],
                      BLECH if kind == GRUEN else STUFE, (1, 1, .84, .84))
        else:
            for x in range(x0, x1, 3):
                for z in range(z0, z1, 3):
                    a, b = min(x+3, x1), min(z+3, z1)
                    panel([(x, h, b), (a, h, b), (a, h, z), (x, h, z)], BLECH, (1,)*4)

        # Umlaufende Fassaden, von innen sichtbare Wandmodule alle 5 m.
        corners = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
        for (x, z), (a, b) in zip(corners, corners[1:] + corners[:1]):
            if kind == BRAUN:
                if (abs(x) == 21 and x == a) or (abs(z) == 21 and z == b):
                    continue
                x, z, a, b = (max(-20, min(20, v)) for v in (x, z, a, b))
                count = (abs(a-x) + abs(b-z)) // 5
            else:
                count = max(1, int((abs(a-x) + abs(b-z)) / 2))
            for i in range(count):
                l, r = x + (a-x)*i/count, x + (a-x)*(i+1)/count
                s, t = z + (b-z)*i/count, z + (b-z)*(i+1)/count
                if kind == GRUEN:
                    # Dreieckige Rampenseiten folgen der Steigung.
                    if l == r:
                        continue
                    panel([(l, (l-x0)*h/(x1-x0), s), (r, (r-x0)*h/(x1-x0), t),
                           (r, 0, t), (l, 0, s)], BLECH, (.9, .9, .45, .45))
                    continue
                if kind == ORANGE:
                    if l == r:
                        if l == x1:
                            panel([(l, h, s), (r, h, t), (r, h-.25, t), (l, h-.25, s)],
                                  (630, 664, 1252, 742), (.8, .8, .55, .55))
                    else:
                        panel([(l, h, s), (r, h, t), (r, 0, t), (l, 0, s)],
                              (630, 664, 786, 664+312*h), (.9, .9, .5, .5))
                    continue
                levels = 2 if kind == ROT else 1
                for j in range(levels):
                    top, bottom = h*(j+1)/levels, h*j/levels
                    rect = {ROT: PFEILER, GELB: BLECH}.get(kind, WAND)
                    tint = (.55, .78, 1) if kind == BLAU else (1, 1, 1)
                    k = .8 if j else .5
                    panel([(l, top, s), (r, top, t), (r, bottom, t), (l, bottom, s)],
                          rect, (1, 1, k, k), tint)
    return pos, nrm, col, idx, uv



def main():
    nodes = [
        {"name": "arena", "mesh": 0},
        {"name": "arena-col", "mesh": 1},
        {"name": "spawn", "translation": [0, 0, 15]},
    ]
    for i, (x, y, z) in enumerate(SPAWNS):
        # glb.quat() um y ergibt im Spiel EntityYaw = -Winkel (Spiegelung beim Laden).
        gier = math.degrees(math.atan2(x, -z))
        nodes.append({"name": "spawn.%03d" % (i + 1), "translation": pos(x, y, z),
                      "rotation": quat(0, 1, 0, -gier)})
    for i, (x, y, z) in enumerate(ZIELE):
        name = "ziel" if i == 0 else "ziel.%03d" % i               # wie Blenders Kopien
        nodes.append({"name": name, "translation": [x, y, -z]})
    for name, (x, y, z) in ITEMS:
        nodes.append({"name": name, "translation": [x, y, -z]})
    with open(os.path.join(HERE, "arena.png"), "rb") as atlas:
        write(OUT, nodes, [arena_mesh(), mesh(SOLIDS, False)],
              "BLTZNXT samples/friendlyfire/werkzeug/arena.py", texture=atlas.read())
    print("%s: %d Kollisionsdreiecke" % (os.path.normpath(OUT), len(mesh(SOLIDS, False)[3]) // 3))


if __name__ == "__main__":
    main()
