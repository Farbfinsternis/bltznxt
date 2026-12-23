; BUG-269 - mit MSZIP gepackte .x-Dateien ("tzip" und "bzip").
; bug269_tzip.x hat mehrere Bloecke, die in den vorigen zurueckgreifen;
; bug269_bzip.x ist dasselbe Gitter binaer. Werte am Original gemessen
; (Blitz3D 11.8).
Graphics3D 320, 240, 32, 2
Zeig "bug269_tzip.x"
Zeig "bug269_bzip.x"
Zeig "bug269_kaputt.x"
End
Function Zeig(n$)
	m = LoadMesh("tests/assets/" + n)
	If m = 0 Then Print n + " nicht geladen" : Return
	v = 0 : t = 0
	For i = 1 To CountSurfaces(m)
		v = v + CountVertices(GetSurface(m, i)) : t = t + CountTriangles(GetSurface(m, i))
	Next
	Print n + " Flaechen " + CountSurfaces(m) + " Vertices " + v + " Dreiecke " + t + " Masse " + Int(MeshWidth(m) * 1000) + " " + Int(MeshHeight(m) * 1000) + " " + Int(MeshDepth(m) * 1000)
End Function
