; BUG-262 - Pruefung wie im Debug-Modus des Originals (bbblitz3d.cpp):
; "Brush does not exist". Vorher ignorierte BLTZNXT das still.

Graphics3D 320,240,0,2
b = CreateBrush()
FreeBrush b
Print "vorher"
BrushColor b,255,0,0
Print "nicht erreicht"
End
