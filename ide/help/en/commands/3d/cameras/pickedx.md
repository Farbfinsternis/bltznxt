---
id: command.pickedx
kind: command
title: PickedX
symbol: PickedX
category: commands/3d/cameras
summary: Returns the x coordinate of the point hit by the last pick.
compat: original
see: [command.camerapick, command.linepick, command.entitypick]
aliases: [pick result]
---

## Syntax

```blitz
value = PickedX()
```

## Returns

The x world coordinate of the hit. It belongs to the last `CameraPick`, `LinePick` or `EntityPick`.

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
    Text 10, 10, "PickedX: " + PickedX()
    Flip
EndIf
WaitKey
End
```
