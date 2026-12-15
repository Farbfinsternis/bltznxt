; Friendly Fire - zweite Karte (daten/arena2.glb, werkzeug/arena2.py) und
; mehrere Startpunkte (karte.bb: karte_spawns, karte_spawn_e).
;
; Prueft ohne Bedienung: die Karte laedt mit Zielen und Items, alle acht
; Startpunkte werden gesammelt, jeder blickt zur Mitte, ein Spieler steht an
; jedem Startpunkt frei (faellt nicht durch, steckt nicht fest), die Rampe
; fuehrt auf die Nordgalerie, und auch die erste Karte hat acht freie
; Startpunkte mit Blick zur Mitte.
; Laeuft im Verzeichnis des Spiels, weil das Spiel seine Daten relativ sucht.

Include "../samples/friendlyfire/karte.bb"
Include "../samples/friendlyfire/spieler.bb"
Include "../samples/friendlyfire/effekte.bb"
Include "../samples/friendlyfire/ziele.bb"
Include "../samples/friendlyfire/waffen.bb"
Include "../samples/friendlyfire/klang.bb"
Include "../samples/friendlyfire/items.bb"
Include "../samples/friendlyfire/runde.bb"

Graphics3D 320,240,0,2
SetBuffer BackBuffer()
SeedRnd 7
ChangeDir "samples/friendlyfire"

Function Gehen(p.Spieler, takte, vor#)
	For t = 1 To takte
		Spieler_Takt(p, vor, 0, False)
		UpdateWorld
		Spieler_Nach(p)
	Next
End Function

Function Fuss#(p.Spieler)
	Return EntityY(p\koerper) - SP_HALB
End Function

Function Spawns_Pruefen$(p.Spieler)
	blick = 0 : steht = 0
	For i = 0 To karte_spawns - 1
		s = karte_spawn_e(i)
		x# = EntityX(s, True) : y# = EntityY(s, True) : z# = EntityZ(s, True)
		TFormVector 0, 0, 1, s, 0
		l# = Sqr(x * x + z * z)
		If TFormedX() * -x / l + TFormedZ() * -z / l > 0.99 Then blick = blick + 1
		Spieler_Setzen(p, x, y, z, EntityYaw(s, True))
		Gehen(p, 60, 0)
		If p\boden And Abs(Fuss(p) - y) < 0.15 And Abs(EntityX(p\koerper) - x) < 0.1 And Abs(EntityZ(p\koerper) - z) < 0.1
			steht = steht + 1
		Else
			Print "  spawn " + i + " bei " + x + "," + y + "," + z + ": fuss " + Fuss(p) + " boden " + p\boden
		EndIf
	Next
	Return "blick zur mitte " + blick + " stehen frei " + steht
End Function

p.Spieler = Spieler_Neu(0, 1, 0, 0)
Effekte_Laden()
Waffen_Laden(p, "daten")

; 1) Laden
Runde_Starten(p, "arena2.glb")
nz = 0 : For zz.Ziel = Each Ziel : nz = nz + 1 : Next
ni = 0 : For it.Item = Each Item : ni = ni + 1 : Next
Print "1 laden:    karte " + (karte_wurzel <> 0) + " ziele " + nz + " items " + ni + " spawns " + karte_spawns + " erster " + (karte_spawn_e(0) = karte_spawn)

; 2) Jeder Startpunkt: Blick zur Mitte, Spieler steht frei
Print "2 spawns:   " + Spawns_Pruefen(p)

; 3) Ueber die Rampe Nord auf die Galerie: nach +x hinauf, dann nach +z hinueber
Spieler_Setzen(p, -14, 0, 10, -90)
Gehen(p, 70, 1)            ; endet auf dem Absatz (x -4..0, Oberkante 3)
oben# = Fuss(p)
p\gier = 0 : RotateEntity p\koerper, 0, 0, 0
Gehen(p, 40, 1)
Print "3 rampe:    oben " + (oben > 2.8) + " galerie " + (Abs(Fuss(p) - 3) < 0.15 And EntityZ(p\koerper) > 12)

; 4) Erste Karte: ebenfalls acht Startpunkte, "spawn" bleibt der erste
Runde_Starten(p, "arena.glb")
Print "4 arena:    spawns " + karte_spawns + " erster " + (karte_spawn_e(0) = karte_spawn) + " einzel " + Int(rd_sx) + "," + Int(rd_sz) + " gier " + Int(rd_sg)
Print "4 spawns:   " + Spawns_Pruefen(p)
Runde_Leeren()
Print "5 leer:     spawns " + karte_spawns
End
