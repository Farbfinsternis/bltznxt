; BUG-262 - Pruefung wie im Debug-Modus des Originals (bbblitz3d.cpp):
; "Surface Index out of range". Vorher ignorierte BLTZNXT das still.

Graphics3D 320,240,0,2
c = CreateCube()
Print "vorher"
s = GetSurface(c,2)
Print "nicht erreicht"
End
