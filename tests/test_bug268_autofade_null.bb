; BUG-268 - EntityAutoFade mit 0,0 blendet die Entity aus.
; Reihenfolge wie Model::doAutoFade: ab "far" weg, sonst ab "near" blenden.
; Werte am Original gemessen (Blitz3D 11.8).
Graphics3D 320, 240, 32, 2
SetBuffer BackBuffer()
cam = CreateCamera()
Global m = CreateCube()
EntityFX m, 1
PositionEntity m, 0, 0, 10
Function Mess(n#, f#)
	EntityAutoFade m, n, f
	RenderWorld
	Print n + "," + f + ": " + Hex(ReadPixel(160, 120))
End Function
RenderWorld
Print "ohne: " + Hex(ReadPixel(160, 120))
Mess 0, 0
Mess 5, 5
Mess 20, 20
Mess 20, 5
Mess 20, 15
Mess 0, 20
Mess 100, 200
Mess -5, -1
Mess 0, 0
c = CopyEntity(m)
HideEntity m
RenderWorld
Print "Kopie: " + Hex(ReadPixel(160, 120))
End
