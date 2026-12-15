---
id: command.pickednx
kind: command
title: PickedNX
symbol: PickedNX
category: commands/3d/cameras
summary: Returns the x part of the surface normal at the point hit by the last pick.
compat: original
see: [command.camerapick, command.linepick, command.entitypick]
aliases: [pick result]
---

## Syntax

```blitz
value = PickedNX()
```

## Returns

The x component of the normal, the direction the hit surface faces. It belongs to the last `CameraPick`, `LinePick` or `EntityPick`.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
EntityPickMode cube, 2
If CameraPick(cam, 320, 240)
    RenderWorld
    Text 10, 10, "PickedNX: " + PickedNX()
    Flip
EndIf
WaitKey
End
```
