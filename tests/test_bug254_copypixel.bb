; BUG-254: CopyPixel ohne LockBuffer sperrt selbst wie ReadPixel/WritePixel
; (vorher tat es still nichts); ReadPixel ausserhalb des Bildschirms ist
; $FF000000; GraphicsDepth im Fenster ist 32, auch bei 0 oder 16.
; Werte am Original gemessen.
Graphics 200, 100, 0, 2
Print "depth0=" + GraphicsDepth()
SetBuffer BackBuffer()
ClsColor 1, 2, 3 : Cls
LockBuffer
WritePixelFast 1, 1, $FFAABBCC
UnlockBuffer
Print "after unlock=" + Hex(ReadPixel(1, 1))
CopyPixel 1, 1, BackBuffer(), 2, 2
Print "copy=" + Hex(ReadPixel(2, 2))
WritePixel 3, 3, $FF112233
CopyPixel 3, 3, BackBuffer(), 4, 4
Print "copy2=" + Hex(ReadPixel(4, 4))
Print "outside=" + Hex(ReadPixel(500, 5)) + " " + Hex(ReadPixel(-1, 0))
Graphics 200, 100, 16, 2
Print "depth16=" + GraphicsDepth()
