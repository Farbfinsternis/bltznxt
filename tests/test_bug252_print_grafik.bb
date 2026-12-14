; BUG-252: Print, Write und Locate zeichnen nach Graphics in den Frontpuffer
; wie Blitz3D (bbgraphics.cpp), mit Bildlauf in ClsColor, unabhaengig vom
; gesetzten Puffer und von Origin. Zaehlwerte am Original gemessen.
; Erst messen, dann ausgeben: Print zeichnet ja ebenfalls ins Fenster.
Graphics 200, 100, 0, 2
ClsColor 0, 0, 255
Cls
img = CreateImage(32, 32)
SetBuffer ImageBuffer(img)
Origin 50, 50
For i = 1 To 20
  Color 255, 255, i * 10
  Print "Line " + i
Next
Write "ab"
Write 12
Color 255, 0, 0
Plot 0, 0
SetBuffer FrontBuffer()
Dim res$(11)
LockBuffer
For band = 0 To 99 Step 10
  t = 0 : b = 0 : k = 0
  For y = band To band + 9 : For x = 0 To 199
    c = ReadPixelFast(x, y) And $FFFFFF
    If c = $0000FF Then b = b + 1 Else If c = 0 Then k = k + 1 Else t = t + 1
  Next : Next
  res(band / 10) = band + ": text=" + t + " blue=" + b + " black=" + k
Next
UnlockBuffer
res(10) = "img plot=" + Hex(ReadPixel(50, 50, ImageBuffer(img)) And $FFFFFF)
For i = 0 To 10 : Print res(i) : Next
End
