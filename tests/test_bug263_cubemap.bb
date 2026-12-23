; BUG-263, BUG-264, BUG-265 - Cube-Maps (Flag 128), TextureBlend 4 (Dot3),
; acht Texturlagen und FreeEntity 0. Alle Werte an Blitz3D 11.8 gemessen; die
; Erwartung ist die Ausgabe des Originals. Anlass: DGX9142.
Graphics3D 320,240,0,2
cam=CreateCamera() : CameraClsColor cam,10,20,30
cube=CreateCube() : EntityFX cube,1
PositionEntity cube,0,0,4

Function Px$()
	RenderWorld
	c=ReadPixel(160,120) And $FFFFFF
	Return ((c Shr 16) And 255)+","+((c Shr 8) And 255)+","+(c And 255)
End Function

; jede Seite viergeteilt: so zeigt sich auch eine Spiegelung
Function Seiten(t)
	For f=0 To 5
		SetCubeFace t,f
		SetBuffer TextureBuffer(t)
		w=TextureWidth(t)/2
		Color 40*f+20,0,0 : Rect 0,0,w,w
		Color 40*f+20,200,0 : Rect w,0,w,w
		Color 40*f+20,0,200 : Rect 0,w,w,w
		Color 40*f+20,200,200 : Rect w,w,w,w
	Next
	SetBuffer BackBuffer()
End Function

t=CreateTexture(64,64,1+128)
Out("groesse "+TextureWidth(t)+"x"+TextureHeight(t))
Seiten t
EntityTexture cube,t
For m=0 To 7
	If m>0 Then SetCubeMode t,m
	For i=0 To 5
		RotateEntity cam,0,0,0 : PositionEntity cam,0,0,0
		If i=0 Then RotateEntity cube,10,20,0
		If i=1 Then RotateEntity cube,-15,-25,0
		If i=2 Then RotateEntity cube,40,10,0
		If i=3 Then RotateEntity cube,-40,-10,0
		; Kamera seitlich und von oben, damit Welt- und Kameraraum sich trennen
		If i=4 Then RotateEntity cube,10,20,0 : PositionEntity cam,4,.5,4 : RotateEntity cam,7,90,0
		If i=5 Then RotateEntity cube,10,20,0 : PositionEntity cam,.3,4,4 : RotateEntity cam,90,0,0
		Out("modus "+m+" lage "+i+": "+Px())
	Next
Next
RotateEntity cam,0,0,0 : PositionEntity cam,0,0,0 : RotateEntity cube,0,0,0

; ungleich skaliert: Normale
SetCubeMode t,2 : ScaleEntity cube,2,1,.3 : RotateEntity cube,15,35,0
Out("skaliert: "+Px())
ScaleEntity cube,1,1,1 : RotateEntity cube,0,0,0

; Puffer: jede Seite hat ihren eigenen Inhalt
b=TextureBuffer(t) : s$=""
For f=0 To 5
	SetCubeFace t,f : s=s+Hex$(ReadPixel(5,5,b) And $FFFFFF)+" "
Next
Out("seiten: "+s)

; Dot3: Vertexfarbe gegen Textur
d=CreateTexture(16,16,1) : TextureBlend d,4
EntityTexture cube,d
For i=0 To 5
	Read r1,g1,b1,r2,g2,b2
	EntityColor cube,r1,g1,b1
	SetBuffer TextureBuffer(d) : ClsColor r2,g2,b2 : Cls : SetBuffer BackBuffer()
	Out("dot3 "+i+": "+Px())
Next
Data 255,128,128, 255,128,128
Data 255,128,128, 192,128,128
Data 128,128,255, 128,128,0
Data 200,200,200, 200,180,160
Data 255,255,255, 160,160,160
Data 0,0,0, 60,90,120
; Dot3 mit Alphakanal, durchscheinend
d2=CreateTexture(16,16,1+2) : TextureBlend d2,4
LockBuffer TextureBuffer(d2)
For y=0 To 15 : For x=0 To 15 : WritePixelFast x,y,$80C08080,TextureBuffer(d2) : Next : Next
UnlockBuffer TextureBuffer(d2)
EntityColor cube,255,128,128 : EntityTexture cube,d2
Out("dot3 alpha: "+Px())
FreeEntity cube

; der Aufbau aus DGX9142: Normalen-Cube-Map, Normalmap (Dot3), dann vier Lagen
cube=CreateCube() : EntityFX cube,1 : PositionEntity cube,0,0,4 : RotateEntity cube,10,20,0
n=CreateTexture(64,64,1+128) : SetCubeMode n,2
For f=0 To 5
	SetCubeFace n,f : SetBuffer TextureBuffer(n)
	ClsColor 128+20*f,140,60+30*f : Cls
Next
SetBuffer BackBuffer()
EntityTexture cube,n,0,0
Out("lage 0: "+Px())
Restore lagen
For i=1 To 7
	Read bl,r,g,bb
	x=CreateTexture(16,16,1) : TextureBlend x,bl
	SetBuffer TextureBuffer(x) : ClsColor r,g,bb : Cls : SetBuffer BackBuffer()
	EntityTexture cube,x,0,i
	Out("lage "+i+": "+Px())
Next
.lagen
Data 4,140,90,20
Data 3,20,30,40
Data 5,120,130,140
Data 2,200,220,240
Data 3,10,0,50
Data 2,250,200,240
Data 3,0,30,0

; Handle 0 tut nichts
FreeEntity 0
Out("FreeEntity 0 ok")
End

Function Out(s$)
	Print s
End Function
