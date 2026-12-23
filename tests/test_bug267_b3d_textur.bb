; BUG-267 - Massstab, Verschiebung und Drehung einer Textur aus einer B3D-Datei.
; Die Datei traegt die Werte der UV-Matrix, nicht die Argumente der Befehle:
; ScaleTexture nimmt den Kehrwert, die beiden anderen das Vorzeichen, und der
; Winkel ist Bogenmass. Dazu die Flaechenzahl aus zwei gleichen Texturen
; (BUG-266). Werte am Original gemessen (Blitz3D 11.8).
Graphics3D 320, 240, 32, 2
SetBuffer BackBuffer()
cam = CreateCamera()
r = LoadAnimMesh("tests/assets/bug267_textur.b3d")
For i = 0 To 7
	q = FindChild(r, "q" + i)
	For j = 0 To 7
		HideEntity FindChild(r, "q" + j)
	Next
	ShowEntity q
	PositionEntity q, 0, 0, 1.6
	RenderWorld
	l$ = "q" + i
	For k = 0 To 5
		l = l + " " + Right(Hex(ReadPixel(83 + k * 29, 53 + k * 23)), 6)
	Next
	Print l
Next
FreeEntity r
m = LoadMesh("tests/assets/bug266_gleich.b3d")
Print "gleiche Textur: Flaechen " + CountSurfaces(m)
m = LoadMesh("tests/assets/bug266_massstab.b3d")
Print "mit Massstab: Flaechen " + CountSurfaces(m)
End
