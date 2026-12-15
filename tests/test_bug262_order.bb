; BUG-262 - Pruefung wie im Debug-Modus des Originals (bbblitz3d.cpp):
; "Entity is not a model or camera". Vorher ignorierte BLTZNXT das still.

Graphics3D 320,240,0,2
p = CreatePivot()
Print "vorher"
EntityOrder p,1
Print "nicht erreicht"
End
