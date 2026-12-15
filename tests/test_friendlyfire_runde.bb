; Friendly Fire - Hauptmenue und Rundenwechsel (menue.bb, runde.bb).
;
; Prueft ohne Bedienung: die Kartenliste aus daten/arena*.glb, die Namen der
; Karten, die Menue-Eintraege und Werte, das Speichern und Laden der
; Einstellungen, und dass eine Runde vollstaendig ab- und wieder aufgebaut
; wird - auch nach Schaden, abgefeuerten Raketen und genommenen Items und
; auch, wenn dieselbe Karte zweimal hintereinander gestartet wird.
; Laeuft im Verzeichnis des Spiels, weil das Spiel seine Daten relativ sucht.

Include "../samples/friendlyfire/karte.bb"
Include "../samples/friendlyfire/spieler.bb"
Include "../samples/friendlyfire/effekte.bb"
Include "../samples/friendlyfire/ziele.bb"
Include "../samples/friendlyfire/waffen.bb"
Include "../samples/friendlyfire/klang.bb"
Include "../samples/friendlyfire/items.bb"
Include "../samples/friendlyfire/runde.bb"
Include "../samples/friendlyfire/menue.bb"

Graphics3D 320,240,0,2
SetBuffer BackBuffer()
SeedRnd 7
ChangeDir "samples/friendlyfire"

Function Lauf(p.Spieler, takte, abzug = False)
	For t = 1 To takte
		Spieler_Takt(p, 0, 0, False)
		Raketen_Fliegen()
		Ziele_Takt()
		UpdateWorld
		Spieler_Nach(p)
		Raketen_Nach(p)
		Waffen_Takt(p, abzug)
		Items_Takt(p)
		Effekte_Takt()
	Next
End Function

Function Zaehlen$()
	nz = 0 : For z.Ziel = Each Ziel : nz = nz + 1 : Next
	ni = 0 : For it.Item = Each Item : ni = ni + 1 : Next
	nm = 0 : For m.Marke = Each Marke : nm = nm + 1 : Next
	nr = 0 : For r.Rakete = Each Rakete : nr = nr + 1 : Next
	nf = 0 : For f.Effekt = Each Effekt : nf = nf + 1 : Next
	If karte_wurzel Then k = 1 Else k = 0
	Return "karte " + k + " ziele " + nz + " items " + ni + " marken " + nm + " raketen " + nr + " effekte " + nf
End Function

; 1) Kartenliste und Namen
Menue_Karten_Suchen()
erste$ = mn_karten(1)
Print "1 karten:   erste " + erste + " sortiert " + (mn_karten_zahl < 2 Or Lower(mn_karten(1)) < Lower(mn_karten(2)))
Print "1 namen:    " + Menue_Karten_Name("arena.glb") + " / " + Menue_Karten_Name("arena2.glb") + " / " + Menue_Karten_Name("arena_wueste.glb")
Print "1 index:    arena " + Menue_Karten_Index("ARENA.GLB") + " fehlt " + Menue_Karten_Index("gibtsnicht.glb")

; 2) Menue-Werte: Kartenwahl laeuft im Kreis, Maus in Grenzen, Textfelder
Spiel_Karte = erste
For i = 1 To mn_karten_zahl : Menue_Wert(ME_KARTE, 1) : Next
Print "2 karte:    nach einer Runde wieder die erste " + (Spiel_Karte = erste)
maus_empf = 0.15
For i = 1 To 200 : Menue_Wert(ME_MAUS, -1) : Next
Print "2 maus:     untere Grenze " + Int(maus_empf * 100)
Spiel_Name = "" : For i = 1 To 20 : Menue_Tippen(ME_NAME, Asc("x")) : Next
Print "2 name:     Laenge " + Len(Spiel_Name)
Menue_Tippen(ME_NAME, 8)
Print "2 name:     " + Spiel_Name
Spiel_Port = 27960 : Menue_Tippen(ME_PORT, 8) : Menue_Tippen(ME_PORT, Asc("a")) : Menue_Tippen(ME_PORT, Asc("1"))
Print "2 port:     " + Spiel_Port
Spiel_Port = 0
Print "2 start:    host ohne port " + Menue_Ausfuehren(ME_HOST, False) + " einzel " + Menue_Ausfuehren(ME_EINZEL, False) + " modus " + Spiel_Modus
Print "2 weiter:   ohne spiel " + Menue_Ausfuehren(ME_WEITER, False) + " mit spiel " + Menue_Ausfuehren(ME_WEITER, True)
Print "2 eintrag:  weiter sichtbar ohne spiel " + (Menue_Text(ME_WEITER, False) <> "") + " naechster nach beenden " + Menue_Naechster(ME_ENDE, 1, False)

; 3) Einstellungen speichern und laden
Spiel_Name = "Opus" : Spiel_Adresse = "192.168.1.20" : Spiel_Port = 27961 : maus_empf = 0.25 : Spiel_Karte = erste
Einstellungen_Speichern()
Spiel_Name = "" : Spiel_Adresse = "" : Spiel_Port = 1 : maus_empf = 0.5
Einstellungen_Laden()
Print "3 laden:    " + Spiel_Name + " " + Spiel_Adresse + " " + Spiel_Port + " maus " + Int(maus_empf * 100) + " karte " + (Spiel_Karte = erste)
DeleteFile MENUE_DATEI

; 4) Eine Runde, dann Schaden, Rakete, Item genommen
p.Spieler = Spieler_Neu(0, 1, 0, 0)
Effekte_Laden()
Waffen_Laden(p, "daten")
Runde_Starten(p, "arena.glb")
vorher$ = Zaehlen()
Print "4 start:    " + vorher + " leben " + p\leben
Lauf(p, 30)
Spieler_Schaden(p, 40)
Waffe_Nehmen(W_RL, 10) : Waffe_Waehlen(W_RL)
Lauf(p, 30, True)
Print "4 gespielt: leben " + p\leben + " raketen da " + (Zaehlen() <> vorher)

; 5) Neues Spiel auf derselben Karte: alles wie beim ersten Start
Runde_Starten(p, "arena.glb")
Print "5 neu:      " + Zaehlen() + " leben " + p\leben + " waffe " + w_aktiv + " gleich " + (Zaehlen() = vorher)

; 6) Andere Karte (die zweite, wenn es eine gibt), dann zurueck
Runde_Starten(p, mn_karten(mn_karten_zahl))   ; die letzte Karte der Liste
Print "6 wechsel:  geladen " + (karte_wurzel <> 0) + " spawn " + (karte_spawn <> 0) + " items " + (First Item <> Null)
Runde_Starten(p, "arena.glb")
Print "6 zurueck:  gleich " + (Zaehlen() = vorher)

; 7) Abbau: nichts von der Karte bleibt
Runde_Leeren()
Print "7 leer:     " + Zaehlen() + " karte$ '" + rd_karte + "'"
End
