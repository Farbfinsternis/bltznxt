; BUG-270 - LoadAnimTexture mit Frames ausserhalb des Bildes ergibt 0, und
; ohne gueltige Framegroesse oder Anzahl wird das ganze Bild geladen
; (cachedtexture.cpp). Werte am Original gemessen (Blitz3D 11.8).
Graphics3D 320, 240, 32, 2
SetBuffer BackBuffer()
Const R64$ = "tests/assets/bug267_raster.png" ; 64x64
Const R43$ = "tests/assets/farben4x3.bmp"     ; 4x3, keine Zweierpotenz

Zeig "alle 16", R64, 16, 16, 0, 16
Zeig "einer zu viel", R64, 16, 16, 0, 17
Zeig "ganz daneben", R64, 16, 16, 20, 1
Zeig "letzter", R64, 16, 16, 15, 1
Zeig "hinter dem letzten", R64, 16, 16, 15, 2
Zeig "Rest rechts und unten zaehlt nicht", R64, 24, 24, 0, 4
Zeig "Rest mitgezaehlt", R64, 24, 24, 0, 5
Zeig "groesser als das Bild", R64, 128, 64, 0, 1
Zeig "genau das Bild", R64, 64, 64, 0, 1
Zeig "4x3 zwoelf", R43, 1, 1, 0, 12
Zeig "4x3 dreizehn", R43, 1, 1, 0, 13
Zeig "Anzahl 0", R64, 16, 16, 0, 0
Zeig "Anzahl -1", R64, 16, 16, 0, -1
Zeig "erster -1", R64, 16, 16, -1, 2
Zeig "Breite 0", R64, 0, 16, 0, 2
Zeig "Hoehe -4", R64, 16, -4, 0, 2
Zeig "Datei fehlt", "gibtsnicht.png", 16, 16, 0, 1
Zeig "Datei fehlt, Anzahl 0", "gibtsnicht.png", 16, 16, 0, 0
End

Function Zeig(s$, d$, w, h, erster, anzahl)
	t = LoadAnimTexture(d, 1, w, h, erster, anzahl)
	If t = 0 Then
		Print s + ": 0"
		Return
	EndIf
	letzter = 0
	If anzahl > 1 And w > 0 And h > 0 And erster >= 0 Then letzter = anzahl - 1
	Print s + ": " + TextureWidth(t) + "x" + TextureHeight(t) + " " + Hex(ReadPixel(0, 0, TextureBuffer(t, letzter)))
	FreeTexture t
End Function
