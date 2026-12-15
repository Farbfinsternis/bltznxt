; BUG-262 - Pruefung wie im Debug-Modus des Originals (bbblitz3d.cpp):
; "Texture does not exist". Vorher ignorierte BLTZNXT das still.

Graphics3D 320,240,0,2
c = CreateCube()
t = CreateTexture(16,16)
FreeTexture t
Print "vorher"
EntityTexture c,t
Print "nicht erreicht"
End
