; BUG-262 - Pruefung wie im Debug-Modus des Originals (bbblitz3d.cpp):
; "Entity cannot be parented to itself!". Vorher ignorierte BLTZNXT das still.

Graphics3D 320,240,0,2
a = CreatePivot() : b = CreatePivot(a)
Print "vorher"
EntityParent a,b
Print "nicht erreicht"
End
