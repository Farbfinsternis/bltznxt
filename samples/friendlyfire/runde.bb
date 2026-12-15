; Friendly Fire - eine Runde auf- und abbauen.
;
; Spieler, Kamera, Waffenmodelle, Effekt-Texturen, Klaenge und Anzeige
; werden einmal beim Programmstart geladen. Was zur Karte gehoert - die Karte
; selbst, ihre Marken, Zielscheiben, Items, fliegende Raketen und Effekte -
; baut Runde_Leeren ab und Runde_Karte wieder auf. So kann man aus dem Menue
; beliebig oft ein neues Spiel auf einer anderen Karte starten.

Global rd_karte$                ; die geladene Karte, "" = keine
Global rd_sx#, rd_sy#, rd_sz#, rd_sg#   ; Startpunkt der Karte

Function Runde_Leeren()
	Effekte_Leeren()
	Waffen_Leeren()
	For z.Ziel = Each Ziel
		If z\ent Then FreeEntity z\ent
		Delete z
	Next
	If zl_vorlage Then FreeEntity zl_vorlage : zl_vorlage = 0
	For it.Item = Each Item
		If it\ent Then FreeEntity it\ent
		Delete it
	Next
	Delete Each Marke
	If karte_wurzel Then FreeEntity karte_wurzel : karte_wurzel = 0
	karte_spawn = 0 : karte_spawns = 0
	rd_karte = ""
End Function

; Laedt eine Karte aus daten/ samt Zielscheiben und Items. Die Karte im
; Menue-Hintergrund ist dieselbe; ist sie schon geladen, wird nur neu bestueckt.
Function Runde_Karte(datei$)
	Runde_Leeren()
	Karte_Laden("daten/" + datei)
	rd_karte = datei
	If karte_spawn
		rd_sx = EntityX(karte_spawn, True) : rd_sy = EntityY(karte_spawn, True) : rd_sz = EntityZ(karte_spawn, True)
		rd_sg = EntityYaw(karte_spawn, True)
	Else
		rd_sx = 0 : rd_sy = 1 : rd_sz = 0 : rd_sg = 0
	EndIf
	Ziele_Laden("daten/ziel.glb")
	Items_Laden("daten/items", "daten")
End Function

; Neues Spiel: frische Karte, Spieler an den Start, nur das MG.
Function Runde_Starten(p.Spieler, datei$)
	Runde_Karte(datei)
	Spieler_Setzen(p, rd_sx, rd_sy, rd_sz, rd_sg)
	Spieler_Beleben(p)
	Waffen_Neu(p)
End Function
