; BUG-266 - zweimal geladene Texturen teilen sich die Bildflaeche.
;
; Blitz3D haelt geladene Dateien in einem Zwischenspeicher (cachedtexture.cpp):
; gleiche Datei und gleiche Flags (nach den Texturfiltern) ergeben ein neues
; Handle auf dieselbe Flaeche. Inhalt, SetCubeFace und SetCubeMode gelten fuer
; alle, TextureBlend und die UV-Werte nur fuer das eine Handle. Aufgefallen an
; DGX9142. Alle erwarteten Werte am Original gemessen (Blitz3D 11.8).
Graphics3D 320, 240, 32, 2
SetBuffer BackBuffer()
Const G$ = "tests/assets/test_grid.png"
Const RASTER$ = "tests/assets/bug267_raster.png"

Function Lies$(t, frame = 0)
	SetBuffer TextureBuffer(t, frame)
	r$ = Hex(ReadPixel(3, 5))
	SetBuffer BackBuffer()
	Return r
End Function

Function Fuell(t, rot, frame = 0)
	SetBuffer TextureBuffer(t, frame)
	ClsColor rot, 0, 0 : Cls : ClsColor 0, 0, 0
	SetBuffer BackBuffer()
End Function

vor = ActiveTextures()
a = LoadTexture(G, 1)
b = LoadTexture(G, 1)
Print "verschiedene Handles " + (a <> b)
Print "gezaehlt " + (ActiveTextures() - vor)
alt$ = Lies(a)
Fuell b, 10
Print "a nach Fuellen von b " + Lies(a)
c = LoadTexture("TESTS\assets\..\assets\Test_Grid.PNG", 1)
Print "andere Schreibweise " + Lies(c)
d = LoadTexture(G, 9)
Print "Flag 9 (Filter gibt 8 dazu) " + Lies(d)
e = LoadTexture(G, 1 + 16)
Print "Flag 17 eigene Flaeche " + (Lies(e) = alt)
Print "gezaehlt " + (ActiveTextures() - vor)

; erst mit dem letzten Handle ist die Flaeche weg
FreeTexture a : FreeTexture b : FreeTexture c
h = LoadTexture(G, 1)
Print "d haelt sie noch " + Lies(h)
FreeTexture d : FreeTexture h
h = LoadTexture(G, 1)
Print "alle frei, neu gelesen " + (Lies(h) = alt)

; eine bemalte Entity haelt sie ebenfalls
m = CreateCube()
EntityTexture m, h
Fuell h, 20
FreeTexture h
Print "gezaehlt mit Entity " + (ActiveTextures() - vor)
h = LoadTexture(G, 1)
Print "Entity haelt sie " + Lies(h)
FreeEntity m
FreeTexture h
Print "gezaehlt danach " + (ActiveTextures() - vor)

; LoadAnimTexture: Ausschnitt gehoert zum Schluessel
x = LoadAnimTexture(RASTER, 1, 8, 8, 0, 2)
y = LoadAnimTexture(RASTER, 1, 8, 8, 0, 2)
z = LoadAnimTexture(RASTER, 1, 8, 8, 1, 1)
z2$ = Lies(z)
Fuell x, 30, 1
Print "Frame 1 geteilt " + Lies(y, 1)
Print "anderer Ausschnitt nicht " + (Lies(z) = z2)
h = LoadTexture(G, 1)
Print "ganzes Bild nicht " + (Lies(h) = alt)

; LoadBrush teilt mit LoadTexture
br = LoadBrush(G, 1)
Fuell h, 40
t = GetBrushTexture(br)
Print "Brush " + Lies(t)

; CreateTexture teilt nie
p = CreateTexture(32, 32) : q = CreateTexture(32, 32)
Fuell p, 50
Print "CreateTexture " + Lies(q)

; Blend und UV-Werte je Handle, Bild am Wuerfel abgelesen
Cls
cam = CreateCamera()
m = CreateCube() : PositionEntity m, 0, 0, 3 : EntityFX m, 1 : EntityColor m, 100, 100, 100
u = LoadTexture(G, 1) : v = LoadTexture(G, 1)
TextureBlend u, 3
EntityTexture m, u : RenderWorld : Print "Add " + Hex(ReadPixel(160, 120))
EntityTexture m, v : RenderWorld : Print "Multiply " + Hex(ReadPixel(160, 120))

; Cube-Map: Seite und Modus gelten fuer beide
k = LoadTexture("tests/assets/test_cube.png", 129)
l = LoadTexture("tests/assets/test_cube.png", 129)
SetCubeFace k, 3 : s3$ = Lies(k)
SetCubeFace l, 0
Print "Seite geteilt " + (Lies(k) <> s3)
SetCubeMode k, 1 : SetCubeMode l, 2
TurnEntity m, 20, 40, 0
EntityColor m, 255, 255, 255
EntityTexture m, k : RenderWorld : p1 = ReadPixel(160, 120)
EntityTexture m, l : RenderWorld : p2 = ReadPixel(160, 120)
SetCubeMode k, 1 : RenderWorld : p3 = ReadPixel(160, 120)
Print "Modus geteilt " + (p1 = p2) + " " + (p1 <> p3)
End
