; BUG-260: versteckte Entities (und Kinder versteckter Eltern) nehmen wie im
; Original (enumEnabled) nicht an Picks, Kollisionen und EntityVisible teil;
; ShowEntity setzt die Kollisionslage zurueck. Werte am Original gemessen.
Graphics3D 200, 100, 0, 2
cam = CreateCamera()
c = CreateCube() : PositionEntity c, 0, 0, 5 : EntityPickMode c, 2
Print "sichtbar " + (LinePick(0, 0, 0, 0, 0, 10) = c)
HideEntity c
Print "versteckt " + (LinePick(0, 0, 0, 0, 0, 10) = c)
ShowEntity c
p = CreatePivot() : k = CreateCube(p) : PositionEntity k, 0, 0, -5 : EntityPickMode k, 2
HideEntity p
Print "kind " + (LinePick(0, 0, 0, 0, 0, -10) = k)
ShowEntity p
s = CreateSphere() : PositionEntity s, 0, 0, 0 : EntityRadius s, 1 : EntityType s, 1
EntityType c, 2 : Collisions 1, 2, 2, 1
HideEntity c
PositionEntity s, 0, 0, 5 : UpdateWorld
Print "koll versteckt " + CountCollisions(s)
ShowEntity c : PositionEntity s, 0, 0, 0 : ResetEntity s
PositionEntity s, 0, 0, 5 : UpdateWorld
Print "koll sichtbar " + CountCollisions(s) + " z " + EntityZ(s)
o = CreatePivot() : PositionEntity o, 0, 0, 10
Print "vis " + EntityVisible(cam, o)
EntityPickMode c, 2, False
Print "vis noobs " + EntityVisible(cam, o)
EntityPickMode c, 2, True : HideEntity c
Print "vis hidden " + EntityVisible(cam, o)
ShowEntity c
PositionEntity s, 0, 0, 0 : ResetEntity s
HideEntity s
PositionEntity s, 0, 0, 8
ShowEntity s
UpdateWorld
Print "nach show " + CountCollisions(s) + " z " + EntityZ(s)
