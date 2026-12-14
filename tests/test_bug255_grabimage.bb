; BUG-255: GrabImage liest wie bbGrabImage aus dem aktuellen Puffer, mit
; Origin der Quelle und Griffpunkt des Image; ausserhalb bleibt der alte
; Inhalt. Werte am Original gemessen (2026-12-14).
Graphics 200, 100, 0, 2
Dim zeilen$(20)
Global n = 0
Color 255, 0, 0 : Rect 10, 10, 20, 20
Color 0, 255, 0 : Rect 40, 10, 20, 20
img = CreateImage(10, 10)
GrabImage img, 15, 15
Merke "plain " + Px(img)
HandleImage img, 30, 0
GrabImage img, 75, 15
Merke "handle " + Px(img)
HandleImage img, 0, 0
Origin 30, 0
GrabImage img, 15, 15
Merke "origin " + Px(img)
Origin 0, 0
src = CreateImage(50, 50)
SetBuffer ImageBuffer(src) : Color 0, 0, 255 : Rect 0, 0, 50, 50
Color 255, 255, 0 : Rect 20, 20, 10, 10
GrabImage img, 5, 5
Merke "frombuf " + Px(img)
Origin 18, 18
GrabImage img, 0, 0
Merke "frombuf origin " + Px(img)
SetBuffer FrontBuffer()
GrabImage img, 195, 95
SetBuffer ImageBuffer(img)
Merke "edge " + Hex(ReadPixel(1, 1)) + " " + Hex(ReadPixel(8, 8))
SetBuffer FrontBuffer()
For i = 0 To n - 1 : Print zeilen(i) : Next
End

Function Px$(img)
	old = GraphicsBuffer()
	SetBuffer ImageBuffer(img)
	r$ = Hex(ReadPixel(2, 2))
	SetBuffer old
	Return r
End Function

Function Merke(s$)
	zeilen(n) = s : n = n + 1
End Function
