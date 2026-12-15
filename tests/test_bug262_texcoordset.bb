; BUG-262 - Pruefung wie im Debug-Modus des Originals (bbblitz3d.cpp):
; "Texture coordinate set out of range". Vorher ignorierte BLTZNXT das still.

Graphics3D 320,240,0,2
m = CreateMesh() : s = CreateSurface(m)
AddVertex s,0,0,0
Print "vorher"
u# = VertexU(s,0,2)
Print "nicht erreicht"
End
