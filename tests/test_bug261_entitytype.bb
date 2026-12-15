; BUG-261 - Pruefung wie im Debug-Modus des Originals (bbblitz3d.cpp):
; "EntityType ID must be in the range 0...999". Vorher ignorierte BLTZNXT das still.

Graphics3D 320,240,0,2
p = CreatePivot()
Print "vorher"
EntityType p,1000
Print "nicht erreicht"
End
