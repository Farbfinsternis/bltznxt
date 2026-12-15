; BUG-262 - Pruefung wie im Debug-Modus des Originals (bbblitz3d.cpp):
; "A mesh cannot be added to itself". Vorher ignorierte BLTZNXT das still.

Graphics3D 320,240,0,2
c = CreateCube()
Print "vorher"
AddMesh c,c
Print "nicht erreicht"
End
