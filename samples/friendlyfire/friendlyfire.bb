; Friendly Fire - ein kleiner Arena-Shooter im Stil von Quake III, geschrieben
; als gewoehnliches Blitz3D-Programm. Konzept: FRIENDLY_FIRE.md.
;
; Stand: Hauptmenue, Kartenwahl, LAN-Mehrspieler (netz.bb). Bewegung,
; drei Waffen mit glTF-Animationen, Zielscheiben, 3D-Klang, Items und Anzeige.
; Karten sind alle daten/arena*.glb (daten/arena.glb von werkzeug/arena.py,
; Klaenge von werkzeug/klaenge.py). Waffen, Scheiben und Items sind Modelle
; von Kenney (www.kenney.nl, CC0), aufbereitet von werkzeug/kenney.py. Eine
; Karte aus Blender kommt ohne Codeaenderung ins Menue, wenn sie den
; Namensregeln folgt und daten/arena<name>.glb heisst.
;
; Steuerung:  Menue: Pfeile/Maus waehlen, Enter starten.
;             Im Spiel: Klick ins Fenster faengt die Maus, Tab gibt sie frei;
;             Esc fuehrt ins Menue (dort "Weiterspielen" oder "Beenden").
;             Maus schauen   W A S D / Pfeile laufen   Leertaste springen
;             linke Maustaste feuern   1 2 3 / Mausrad Waffe waehlen
;             F1 Anzeige
;
; Rocket-Jump: nach unten schauen, springen und im selben Moment feuern -
; die grosse Gesundheit liegt oben auf der Saeule.
;
; Wer stirbt (auch durch die eigene Rakete oder beim Sturz aus der Welt),
; erscheint nach zwei Sekunden am Start neu, mit 125 Leben und dem MG.
;
; Die Maus wird nur gefangen, solange man spielt: zum Umsehen setzt das
; Programm sie in jedem Bild in die Fenstermitte, und das darf nicht
; passieren, bevor man ins Fenster geklickt hat.
;
; Die Welt laeuft in festen Takten zu 1/60 s, unabhaengig von der Bildrate:
; Bewegung und Kollision sind so bei jedem Rechner dieselben, und glTF-
; Animationen zaehlen ebenfalls 60 Bilder je Sekunde.

Include "karte.bb"
Include "spieler.bb"
Include "effekte.bb"
Include "ziele.bb"
Include "waffen.bb"
Include "klang.bb"
Include "items.bb"
Include "anzeige.bb"
Include "runde.bb"
Include "menue.bb"
Include "figuren.bb"
Include "netz.bb"

Const TOT_WARTEN# = 2.0     ; so lange liegt man tot, dann erscheint man neu

AppTitle "Friendly Fire"
Graphics3D 1024, 768, 0, 2
SetBuffer BackBuffer()

AmbientLight 90, 90, 100
sonne = CreateLight(1)
LightColor sonne, 230, 220, 200
RotateEntity sonne, 55, -35, 0

; Einmal fuer das ganze Programm
Global ich.Spieler = Spieler_Neu(0, 1, 0, 0)
CameraClsColor ich\kamera, 110, 150, 200
Effekte_Laden()
Waffen_Laden(ich, "daten")
Klang_Laden(ich\kamera, "daten/klang")
Anzeige_Laden(ich)
Menue_Laden()
SetFont az_klein

; Zustand der laufenden Runde
Global ff_wunden, ff_war_tot, ff_tot_zeit#
Global ff_anzeige = True
Global ff_sprung, ff_gefangen, ff_abzug_frei
Global ff_zeit, ff_rest#
Global ff_bilder, ff_bilder_zeit, ff_fps

; Die Karte des Menue-Hintergrunds ist gleich die zuletzt gewaehlte.
If Menue_Karten_Index(Spiel_Karte) = 0 And mn_karten_zahl > 0 Then Spiel_Karte = mn_karten(1)
Runde_Karte(Spiel_Karte)

laeuft = False
Repeat
	wahl = Menue_Zeigen(laeuft, ich\kamera)
	If wahl = MW_ENDE Then Exit
	If wahl = MW_START
		If laeuft Then Netz_Beenden()
		Runde_Starten(ich, Spiel_Karte)
		laeuft = True
		If Spiel_Modus <> SM_EINZEL
			If Not Netz_Starten(ich)
				Menue_Meldung(Netz_Fehler)
				laeuft = False
			EndIf
		EndIf
		If laeuft Then Spiel_Vorbereiten()
	EndIf
	If laeuft
		Spiel_Schleife()
		If Netz_Aktiv()
			Netz_Beenden()
			laeuft = False
			If Netz_Fehler <> "" Then Menue_Meldung(Netz_Fehler)
		EndIf
	EndIf
Forever
Netz_Beenden()
Einstellungen_Speichern()
End

; ---------------------------------------------------------------------------

Function Spiel_Vorbereiten()
	ff_wunden = 0 : ff_war_tot = False : ff_tot_zeit = 0
	ff_sprung = False
	ff_gefangen = False
	ff_abzug_frei = False       ; der Klick, der die Maus faengt, schiesst nicht
	ff_bilder = 0 : ff_bilder_zeit = MilliSecs() : ff_fps = 0
End Function

; Spielt, bis Esc gedrueckt wird (dann zurueck ins Menue).
Function Spiel_Schleife()
	ff_zeit = MilliSecs()
	ff_rest = 0
	If ff_gefangen
		HidePointer
		MoveMouse GraphicsWidth() / 2, GraphicsHeight() / 2
		MouseXSpeed() : MouseYSpeed()
		ff_abzug_frei = False
	EndIf
	Repeat
		If KeyHit(59) Then ff_anzeige = Not ff_anzeige

		; Esc fuehrt ins Menue; Tab gibt die Maus frei, ein Klick faengt sie wieder
		If KeyHit(1) Then Return
		If ff_gefangen
			If KeyHit(15)
				ff_gefangen = False
				ShowPointer
			EndIf
		Else
			If MouseHit(1)
				ff_gefangen = True
				ff_abzug_frei = False
				HidePointer
				MoveMouse GraphicsWidth() / 2, GraphicsHeight() / 2
				MouseXSpeed() : MouseYSpeed()
			EndIf
		EndIf

		vor# = 0 : seit# = 0 : abzug = False
		If ff_gefangen And ich\tot
			; tot: nur umsehen
			Spieler_Schauen(ich, -MouseXSpeed() * maus_empf, MouseYSpeed() * maus_empf)
			MoveMouse GraphicsWidth() / 2, GraphicsHeight() / 2
			KeyHit(57) : ff_abzug_frei = False
		ElseIf ff_gefangen
			If KeyHit(57) Then ff_sprung = True
			If MouseDown(1)
				abzug = ff_abzug_frei
			Else
				ff_abzug_frei = True
			EndIf
			For i = 1 To W_ANZAHL
				If KeyHit(1 + i) Then Waffe_Waehlen(i)
			Next
			rad = MouseZSpeed()
			If rad > 0 Then Waffe_Blaettern(1)
			If rad < 0 Then Waffe_Blaettern(-1)
			; Schauen einmal je Bild, nicht je Takt - die Maus soll sofort folgen.
			Spieler_Schauen(ich, -MouseXSpeed() * maus_empf, MouseYSpeed() * maus_empf)
			MoveMouse GraphicsWidth() / 2, GraphicsHeight() / 2
			If KeyDown(17) Or KeyDown(200) Then vor = vor + 1
			If KeyDown(31) Or KeyDown(208) Then vor = vor - 1
			If KeyDown(32) Or KeyDown(205) Then seit = seit + 1
			If KeyDown(30) Or KeyDown(203) Then seit = seit - 1
		EndIf

		; Feste Takte nachholen; nach einer langen Pause hoechstens eine
		; Viertelsekunde, sonst rennt die Welt davon.
		jetzt = MilliSecs()
		ff_rest = ff_rest + (jetzt - ff_zeit) / 1000.0
		ff_zeit = jetzt
		If ff_rest > 0.25 Then ff_rest = 0.25
		While ff_rest >= TAKT
			Spiel_Takt(vor, seit, abzug)
			If Netz_Aktiv() And Netz_Fehler <> "" Then Return
			ff_rest = ff_rest - TAKT
		Wend

		RenderWorld
		Netz_Bild(ich)
		Spiel_Zeichnen()
		Flip
	Forever
End Function

Function Spiel_Takt(vor#, seit#, abzug)
	If Netz_Aktiv()
		Netz_Takt(ich, vor, seit, ff_sprung, abzug)
		ff_sprung = False
		Return
	EndIf
	Spieler_Takt(ich, vor, seit, ff_sprung)
	ff_sprung = False
	Raketen_Fliegen()
	Ziele_Takt()
	UpdateWorld
	Spieler_Nach(ich)
	Raketen_Nach(ich)
	Waffen_Takt(ich, abzug)
	Items_Takt(ich)
	Effekte_Takt()

	; Aus der Welt gefallen: das ist tot, wie in Quake.
	If EntityY(ich\koerper) < -50 Then Spieler_Schaden(ich, 1000)
	If ich\wunden > ff_wunden And (Not ich\tot) Then Klang(kl_schmerz, ich\kamera)
	ff_wunden = ich\wunden
	If ich\tot
		If Not ff_war_tot Then Klang(kl_tod, ich\kamera) : ff_tot_zeit = 0
		ff_tot_zeit = ff_tot_zeit + TAKT
		If ff_tot_zeit >= TOT_WARTEN
			Spieler_Setzen(ich, rd_sx, rd_sy, rd_sz, rd_sg)
			Spieler_Beleben(ich)
			Waffen_Neu(ich)
		EndIf
	EndIf
	ff_war_tot = ich\tot
	Anzeige_Takt(ich)
End Function

Function Spiel_Zeichnen()
	ff_bilder = ff_bilder + 1
	If MilliSecs() - ff_bilder_zeit >= 1000
		ff_fps = ff_bilder : ff_bilder = 0 : ff_bilder_zeit = MilliSecs()
	EndIf
	If ff_anzeige
		Color 255, 255, 255
		Text 10, 10, "Friendly Fire - " + Menue_Karten_Name(rd_karte) + "   (F1 Anzeige, Tab Maus frei, Esc Menue)"
		Text 10, 30, "Tempo " + Int(Spieler_Tempo(ich) * 10) / 10.0 + " m/s   " + ff_fps + " fps"
		If ich\boden Then b$ = "Boden" Else b$ = "Luft"
		Text 10, 50, "x " + Int(EntityX(ich\koerper)) + "  y " + Int(EntityY(ich\koerper) - SP_HALB) + "  z " + Int(EntityZ(ich\koerper)) + "   " + b
		If Not Netz_Aktiv() Then Text 10, 70, "Treffer " + zl_treffer + "   Scheiben zerstoert " + zl_zerstoert + "   Schuesse " + w_schuesse
	EndIf
	Anzeige_Zeichnen(ich)
	If ff_gefangen
		; Fadenkreuz
		Color 255, 255, 255
		Rect GraphicsWidth() / 2 - 1, GraphicsHeight() / 2 - 1, 3, 3
	Else
		Color 255, 255, 255
		Text GraphicsWidth() / 2, GraphicsHeight() / 2, "Klick ins Fenster zum Spielen - Tab gibt die Maus frei, Esc fuehrt ins Menue", True, True
	EndIf
End Function
