; BUG-263 - LoadTexture mit Flag 128: sechs Seiten nebeneinander im Bild.
; Erwartung am Original gemessen (Blitz3D 11.8).
Graphics3D 320,240,0,2
cam=CreateCamera()
cube=CreateCube() : EntityFX cube,1 : PositionEntity cube,0,0,4

img=CreateImage(192,32) : SetBuffer ImageBuffer(img)
For f=0 To 5
	Color 40*f+20,0,100 : Rect f*32,0,32,16
	Color 40*f+20,200,100 : Rect f*32,16,32,16
Next
SaveBuffer ImageBuffer(img),"__cube_tmp.bmp"
; 100 ist nicht durch sechs teilbar
img2=CreateImage(100,16) : SaveBuffer ImageBuffer(img2),"__cube_tmp2.bmp"
SetBuffer BackBuffer()

t=LoadTexture("__cube_tmp.bmp",1+128)
Out("groesse "+TextureWidth(t)+"x"+TextureHeight(t))
b=TextureBuffer(t)
Out("seite nach dem laden "+Hex$(ReadPixel(4,4,b) And $FFFFFF))
For f=0 To 5
	SetCubeFace t,f
	Out("seite "+f+" "+Hex$(ReadPixel(4,4,b) And $FFFFFF)+" "+Hex$(ReadPixel(4,28,b) And $FFFFFF))
Next
EntityTexture cube,t : SetCubeMode t,2
For i=0 To 2
	If i=0 Then RotateEntity cube,20,0,0
	If i=1 Then RotateEntity cube,-20,0,0
	If i=2 Then RotateEntity cube,0,0,0 : EntityFX cube,1 : SetCubeMode t,1 : RotateEntity cube,30,30,0
	RenderWorld
	Out("bild "+i+" "+Hex$(ReadPixel(160,120) And $FFFFFF))
Next
Out("nicht teilbar "+LoadTexture("__cube_tmp2.bmp",1+128))
DeleteFile "__cube_tmp.bmp" : DeleteFile "__cube_tmp2.bmp"
End

Function Out(s$)
	Print s
End Function
