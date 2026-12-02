; GitHub-Issue #1 (SCP - Containment Breach, RMesh_Model_Viewer.bb):
;
; 1) AddMesh behielt die Brushes der Quelle nicht: alle Flaechen landeten in
;    Flaeche 0 des Ziels, die Texturen gingen verloren, die Raeume waren
;    weiss. Im Original (MeshModel::Rep::add) kommt jede Flaeche in die
;    Flaeche des Ziels mit gleichem Brush, sonst in eine neue. CopyMesh ist
;    dasselbe in ein leeres Netz.
; 2) LoadTexture mit einem Ordner ("GFX\map\") stuerzte unter Linux ab; im
;    Original liefern die Lade-Befehle still 0.
;
; Die Zeilen sind am Original gemessen (Blitz3D 1.108).
Graphics3D 320,240,0,2

Function Tri(s)
	v0 = AddVertex(s, 0, 0, 0) : v1 = AddVertex(s, 1, 0, 0) : v2 = AddVertex(s, 0, 1, 0)
	AddTriangle s, v0, v1, v2
End Function

Function Show(name$, m)
	Print name + ": " + CountSurfaces(m) + " surfaces"
	For i = 1 To CountSurfaces(m)
		sf = GetSurface(m, i)
		br = GetSurfaceBrush(sf)
		t$ = ""
		For k = 0 To 2
			If GetBrushTexture(br, k) <> 0 Then t = t + " tex" + k
		Next
		Print "  " + i + ": " + CountVertices(sf) + " verts, " + CountTriangles(sf) + " tris" + t
		FreeBrush br
	Next
End Function

tex1 = CreateTexture(8, 8)
tex2 = CreateTexture(16, 16)

; Wie der RMesh-Lader: eine leere erste Flaeche, die zweite mit Texturen in
; den Lagen 1 und 2 (Lage 0 leer), der Brush gleich wieder freigegeben
child = CreateMesh()
CreateSurface(child)
b = CreateBrush()
BrushTexture b, tex1, 0, 1
BrushTexture b, tex2, 0, 2
s = CreateSurface(child)
PaintSurface s, b
FreeBrush b
Tri(s) : Tri(s)
Show("child", child)

dest = CreateMesh()
AddMesh child, dest
Show("dest", dest)
; Die Texturen selbst, an ihrer Breite erkannt (Lage 1: 8, Lage 2: 16)
br = GetSurfaceBrush(GetSurface(dest, 2))
Print "dest textures " + TextureWidth(GetBrushTexture(br, 1)) + " " + TextureWidth(GetBrushTexture(br, 2))
FreeBrush br

; Ein zweites Netz mit demselben Brush wird zusammengelegt, ein anderes nicht
child2 = CreateMesh()
b = CreateBrush()
BrushTexture b, tex1, 0, 1
BrushTexture b, tex2, 0, 2
s = CreateSurface(child2, b)
Tri(s)
b2 = CreateBrush(255, 0, 0)
s = CreateSurface(child2, b2)
Tri(s)
AddMesh child2, dest
Show("dest + child2", dest)

cp = CopyMesh(child2)
Show("copy", cp)
br = GetSurfaceBrush(GetSurface(cp, 1))
Print "copy textures " + TextureWidth(GetBrushTexture(br, 1)) + " " + TextureWidth(GetBrushTexture(br, 2))
FreeBrush br

; Ziel mit eigener Flaeche: CreateCube hat den Vorgabebrush
cube = CreateCube()
AddMesh child, cube
Show("cube + child", cube)

; Ein Ordner statt einer Datei
CreateDir "issue1_dir"
Print "LoadTexture dir " + LoadTexture("issue1_dir")
Print "LoadTexture dir\ " + LoadTexture("issue1_dir\")
Print "LoadImage dir " + LoadImage("issue1_dir")
Print "LoadMesh dir " + LoadMesh("issue1_dir")
DeleteDir "issue1_dir"
End
