; BUG-262 - Pruefung wie im Debug-Modus des Originals (bbblitz3d.cpp):
; "Illegal number of texture frames". Vorher ignorierte BLTZNXT das still.

Graphics3D 320,240,0,2
Print "vorher"
t = CreateTexture(16,16,1,0)
Print "nicht erreicht"
End
