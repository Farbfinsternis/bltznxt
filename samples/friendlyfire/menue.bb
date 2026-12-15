; Friendly Fire - das Hauptmenue.
;
; Eine Liste von Eintraegen ueber der langsam umkreisten Karte. Bedienung mit
; Maus (zeigen, klicken; bei Werten links/rechts der Mitte klicken) oder
; Tastatur (Pfeile hoch/runter waehlen, links/rechts aendern, Enter
; ausfuehren, Esc zurueck ins Spiel bzw. Beenden). Textfelder nehmen getippte
; Zeichen auf, Ruecktaste loescht.
;
; Was das Menue entscheidet, steht danach in den Spiel_-Globals; netz.bb und
; das Hauptprogramm lesen sie:
;
;   Spiel_Modus     SM_EINZEL, SM_HOST oder SM_CLIENT
;   Spiel_Karte$    Dateiname unter daten/, z. B. "arena.glb"
;   Spiel_Adresse$  Client: Rechnername oder IP des Hosts
;   Spiel_Port      UDP-Port, Vorgabe 27960
;   Spiel_Name$     Spielername
;   maus_empf#      Grad je Pixel
;
; Die Einstellungen (alles ausser dem Modus) merkt sich das Spiel in
; einstellungen.txt neben dem Programm.

Const SM_EINZEL = 0, SM_HOST = 1, SM_CLIENT = 2

Const MW_WEITER = 1, MW_START = 2, MW_ENDE = 3   ; Ergebnis von Menue_Zeigen

Const ME_WEITER = 1, ME_EINZEL = 2, ME_HOST = 3, ME_CLIENT = 4
Const ME_KARTE = 5, ME_NAME = 6, ME_ADRESSE = 7, ME_PORT = 8, ME_MAUS = 9, ME_ENDE = 10
Const ME_ANZAHL = 10

Const MENUE_DATEI$ = "einstellungen.txt"

Global Spiel_Modus = SM_EINZEL
Global Spiel_Karte$ = "arena.glb"
Global Spiel_Adresse$ = "127.0.0.1"
Global Spiel_Port = 27960
Global Spiel_Name$ = "Spieler"
Global maus_empf# = 0.15

Global mn_kamera, mn_titel, mn_eintrag, mn_klein, mn_bild
Global mn_wahl = ME_EINZEL
Global mn_meldung$, mn_meldung_zeit
Global mn_winkel#

Dim mn_karten$(32)
Global mn_karten_zahl

; ---------------------------------------------------------------------------

Function Menue_Laden()
	mn_kamera = CreateCamera()
	CameraRange mn_kamera, 0.05, 1000
	CameraClsColor mn_kamera, 20, 24, 36
	CameraProjMode mn_kamera, 0
	mn_titel = LoadFont("Arial", 72, True)
	mn_eintrag = LoadFont("Arial", 28, True)
	mn_klein = LoadFont("Arial", 16)
	mn_bild = LoadImage("daten/menue/titel.png")   ; darf fehlen (Astra liefert es)
	Menue_Karten_Suchen()
	Einstellungen_Laden()
End Function

; Alle daten/arena*.glb sind spielbare Karten.
Function Menue_Karten_Suchen()
	mn_karten_zahl = 0
	d = ReadDir("daten")
	If d = 0 Then Return
	Repeat
		f$ = NextFile(d)
		If f = "" Then Exit
		l$ = Lower(f)
		If Left(l, 5) = "arena" And Right(l, 4) = ".glb" And mn_karten_zahl < 32
			mn_karten_zahl = mn_karten_zahl + 1
			mn_karten(mn_karten_zahl) = f
		EndIf
	Forever
	CloseDir d
	; sortieren, damit "arena" vor "arena2" steht
	For i = 1 To mn_karten_zahl - 1
		For j = i + 1 To mn_karten_zahl
			If Lower(mn_karten(j)) < Lower(mn_karten(i))
				t$ = mn_karten(i) : mn_karten(i) = mn_karten(j) : mn_karten(j) = t
			EndIf
		Next
	Next
End Function

Function Menue_Karten_Index(datei$)
	For i = 1 To mn_karten_zahl
		If Lower(mn_karten(i)) = Lower(datei) Then Return i
	Next
	Return 0
End Function

; "arena2.glb" -> "Arena 2"
Function Menue_Karten_Name$(datei$)
	n$ = datei
	If Lower(Right(n, 4)) = ".glb" Then n = Left(n, Len(n) - 4)
	If Lower(Left(n, 5)) = "arena"
		rest$ = Mid(n, 6)
		If Left(rest, 1) = "_" Or Left(rest, 1) = "-" Then rest = Mid(rest, 2)
		If rest = "" Then Return "Arena"
		Return "Arena " + Upper(Left(rest, 1)) + Mid(rest, 2)
	EndIf
	Return n
End Function

Function Menue_Meldung(text$)
	mn_meldung = text
	mn_meldung_zeit = MilliSecs()
End Function

; ---------------------------------------------------------------------------
; Einstellungen: eine Zeile je Wert, "schluessel=wert".

Function Einstellungen_Laden()
	f = ReadFile(MENUE_DATEI)
	If f = 0 Then Return
	While Not Eof(f)
		z$ = Trim(ReadLine(f))
		p = Instr(z, "=")
		If p
			k$ = Lower(Trim(Left(z, p - 1))) : w$ = Trim(Mid(z, p + 1))
			Select k
			Case "karte" : If Menue_Karten_Index(w) Then Spiel_Karte = w
			Case "name" : If w <> "" Then Spiel_Name = Left(w, 16)
			Case "adresse" : If w <> "" Then Spiel_Adresse = w
			Case "port" : If Int(w) > 0 And Int(w) < 65536 Then Spiel_Port = Int(w)
			Case "maus" : If Float(w) >= 0.02 And Float(w) <= 1.0 Then maus_empf = Float(w)
			End Select
		EndIf
	Wend
	CloseFile f
End Function

Function Einstellungen_Speichern()
	f = WriteFile(MENUE_DATEI)
	If f = 0 Then Return
	WriteLine f, "karte=" + Spiel_Karte
	WriteLine f, "name=" + Spiel_Name
	WriteLine f, "adresse=" + Spiel_Adresse
	WriteLine f, "port=" + Spiel_Port
	WriteLine f, "maus=" + maus_empf
	CloseFile f
End Function

; ---------------------------------------------------------------------------

Function Menue_Text$(e, laeuft)
	Select e
	Case ME_WEITER : If laeuft Then Return "Weiterspielen" Else Return ""
	Case ME_EINZEL : Return "Einzelspieler"
	Case ME_HOST : Return "Mehrspieler: Spiel eroeffnen"
	Case ME_CLIENT : Return "Mehrspieler: Spiel beitreten"
	Case ME_KARTE : Return "Karte   < " + Menue_Karten_Name(Spiel_Karte) + " >"
	Case ME_NAME : Return "Name   " + Spiel_Name
	Case ME_ADRESSE : Return "Host-Adresse   " + Spiel_Adresse
	Case ME_PORT : Return "Port   " + Spiel_Port
	Case ME_MAUS : Return "Mausempfindlichkeit   < " + Int(maus_empf * 100) + " >"
	Case ME_ENDE : Return "Beenden"
	End Select
End Function

Function Menue_Textfeld(e)
	Return e = ME_NAME Or e = ME_ADRESSE Or e = ME_PORT
End Function

Function Menue_Wert(e, richtung)
	Select e
	Case ME_KARTE
		If mn_karten_zahl = 0 Then Return
		i = Menue_Karten_Index(Spiel_Karte) + richtung
		If i < 1 Then i = mn_karten_zahl
		If i > mn_karten_zahl Then i = 1
		Spiel_Karte = mn_karten(i)
	Case ME_MAUS
		maus_empf = maus_empf + richtung * 0.01
		If maus_empf < 0.02 Then maus_empf = 0.02
		If maus_empf > 1.0 Then maus_empf = 1.0
	End Select
End Function

Function Menue_Tippen(e, z)
	Select e
	Case ME_NAME
		If z = 8
			If Len(Spiel_Name) Then Spiel_Name = Left(Spiel_Name, Len(Spiel_Name) - 1)
		ElseIf z >= 32 And z < 127 And Len(Spiel_Name) < 16
			Spiel_Name = Spiel_Name + Chr(z)
		EndIf
	Case ME_ADRESSE
		If z = 8
			If Len(Spiel_Adresse) Then Spiel_Adresse = Left(Spiel_Adresse, Len(Spiel_Adresse) - 1)
		ElseIf z > 32 And z < 127 And Len(Spiel_Adresse) < 64
			Spiel_Adresse = Spiel_Adresse + Chr(z)
		EndIf
	Case ME_PORT
		p$ = Str(Spiel_Port)
		If Spiel_Port = 0 Then p = ""
		If z = 8
			If Len(p) Then p = Left(p, Len(p) - 1)
		ElseIf z >= 48 And z <= 57 And Len(p) < 5
			p = p + Chr(z)
		EndIf
		Spiel_Port = Int(p)
		If Spiel_Port > 65535 Then Spiel_Port = 65535
	End Select
End Function

Function Menue_Zeile_Y(e)
	Return 260 + (e - 1) * 42
End Function

; Fuehrt den gewaehlten Eintrag aus; Ergebnis 0 = im Menue bleiben.
Function Menue_Ausfuehren(e, laeuft)
	Select e
	Case ME_WEITER : If laeuft Then Return MW_WEITER
	Case ME_EINZEL : Spiel_Modus = SM_EINZEL : Return MW_START
	Case ME_HOST
		If Spiel_Port <= 0 Then Menue_Meldung("Bitte einen Port angeben") : Return 0
		Spiel_Modus = SM_HOST : Return MW_START
	Case ME_CLIENT
		If Trim(Spiel_Adresse) = "" Then Menue_Meldung("Bitte die Adresse des Hosts angeben") : Return 0
		If Spiel_Port <= 0 Then Menue_Meldung("Bitte einen Port angeben") : Return 0
		Spiel_Modus = SM_CLIENT : Return MW_START
	Case ME_KARTE : Menue_Wert(e, 1)
	Case ME_ENDE : Return MW_ENDE
	End Select
	Return 0
End Function

; Zeigt das Menue, bis etwas gewaehlt ist. laeuft = ein Spiel ist im Gang
; (dann gibt es "Weiterspielen", und Esc kehrt dorthin zurueck).
; Die Karte im Hintergrund ist die zuletzt geladene (karte_wurzel).
Function Menue_Zeigen(laeuft, spieler_kamera)
	ShowPointer
	FlushKeys : FlushMouse
	If laeuft
		mn_wahl = ME_WEITER
	ElseIf mn_wahl = ME_WEITER
		mn_wahl = ME_EINZEL
	EndIf
	CameraProjMode spieler_kamera, 0
	CameraProjMode mn_kamera, 1
	ergebnis = 0
	While ergebnis = 0
		; --- Eingabe
		If KeyHit(200) Then mn_wahl = Menue_Naechster(mn_wahl, -1, laeuft)
		If KeyHit(208) Then mn_wahl = Menue_Naechster(mn_wahl, 1, laeuft)
		If KeyHit(203) Then Menue_Wert(mn_wahl, -1)
		If KeyHit(205) Then Menue_Wert(mn_wahl, 1)
		If KeyHit(28) Or KeyHit(156) Then ergebnis = Menue_Ausfuehren(mn_wahl, laeuft)
		If KeyHit(1)
			If laeuft Then ergebnis = MW_WEITER Else mn_wahl = ME_ENDE
		EndIf
		z = GetKey()
		If z And Menue_Textfeld(mn_wahl) And z <> 13 Then Menue_Tippen(mn_wahl, z)

		mx = MouseX() : my = MouseY()
		For e = 1 To ME_ANZAHL
			If Menue_Text(e, laeuft) <> ""
				y = Menue_Zeile_Y(e)
				If my >= y - 18 And my < y + 18 And Abs(mx - GraphicsWidth() / 2) < 300
					If MouseXSpeed() <> 0 Or MouseYSpeed() <> 0 Then mn_wahl = e
					If MouseHit(1)
						mn_wahl = e
						If e = ME_KARTE Or e = ME_MAUS
							If mx < GraphicsWidth() / 2 Then Menue_Wert(e, -1) Else Menue_Wert(e, 1)
						ElseIf Not Menue_Textfeld(e)
							ergebnis = Menue_Ausfuehren(e, laeuft)
						EndIf
					EndIf
				EndIf
			EndIf
		Next
		MouseHit(1)

		; --- Bild: Karte langsam umkreisen
		mn_winkel = mn_winkel + 0.1
		If karte_wurzel
			PositionEntity mn_kamera, Sin(mn_winkel) * 18, 9, Cos(mn_winkel) * 18
			PointEntity mn_kamera, karte_wurzel
			RenderWorld
		Else
			Cls
		EndIf

		Menue_Zeichnen(laeuft)
		Flip
	Wend
	FlushKeys : FlushMouse
	CameraProjMode mn_kamera, 0
	CameraProjMode spieler_kamera, 1
	Einstellungen_Speichern()
	Return ergebnis
End Function

Function Menue_Naechster(e, richtung, laeuft)
	For i = 1 To ME_ANZAHL
		e = e + richtung
		If e < 1 Then e = ME_ANZAHL
		If e > ME_ANZAHL Then e = 1
		If Menue_Text(e, laeuft) <> "" Then Return e
	Next
	Return e
End Function

Function Menue_Zeichnen(laeuft)
	w = GraphicsWidth()
	If mn_bild
		DrawImage mn_bild, (w - ImageWidth(mn_bild)) / 2, 40
	Else
		SetFont mn_titel
		Color 0, 0, 0 : Text w / 2 + 3, 123, "FRIENDLY FIRE", True, True
		Color 255, 180, 60 : Text w / 2, 120, "FRIENDLY FIRE", True, True
	EndIf
	SetFont mn_eintrag
	For e = 1 To ME_ANZAHL
		t$ = Menue_Text(e, laeuft)
		If t <> ""
			y = Menue_Zeile_Y(e)
			If e = mn_wahl
				Color 255, 220, 120
				If Menue_Textfeld(e) And (MilliSecs() / 400) Mod 2 Then t = t + "_"
				Text w / 2 - 290, y, ">", False, True
			Else
				Color 200, 205, 215
			EndIf
			Color 0, 0, 0 : Text w / 2 + 2, y + 2, t, True, True
			If e = mn_wahl Then Color 255, 220, 120 Else Color 200, 205, 215
			Text w / 2, y, t, True, True
		EndIf
	Next
	SetFont mn_klein
	Color 170, 175, 185
	Text w / 2, GraphicsHeight() - 40, "Pfeile waehlen, links/rechts aendern, Enter startet, Esc zurueck - oder mit der Maus", True, True
	If mn_meldung <> "" And MilliSecs() - mn_meldung_zeit < 4000
		Color 255, 90, 70
		Text w / 2, GraphicsHeight() - 70, mn_meldung, True, True
	EndIf
End Function
