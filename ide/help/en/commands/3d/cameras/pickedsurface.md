---
id: command.pickedsurface
kind: command
title: PickedSurface
symbol: PickedSurface
category: commands/3d/cameras
summary: Returns the surface hit by the last pick.
compat: original
see: [command.camerapick, command.linepick, command.entitypick]
aliases: [pick result]
---

## Syntax

```blitz
value = PickedSurface()
```

## Returns

The surface of the mesh that was hit, or 0 if no mesh triangle was hit. It belongs to the last `CameraPick`, `LinePick` or `EntityPick`.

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
    Text 10, 10, "PickedSurface: " + PickedSurface()
    Flip
EndIf
WaitKey
End
```
