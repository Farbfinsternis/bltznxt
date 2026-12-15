---
id: command.pickedny
kind: command
title: PickedNY
symbol: PickedNY
category: commands/3d/cameras
summary: Returns the y part of the surface normal at the point hit by the last pick.
compat: original
see: [command.camerapick, command.linepick, command.entitypick]
aliases: [pick result]
---

## Syntax

```blitz
value = PickedNY()
```

## Returns

The y component of the normal; 1 for a floor, -1 for a ceiling. It belongs to the last `CameraPick`, `LinePick` or `EntityPick`.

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
    Text 10, 10, "PickedNY: " + PickedNY()
    Flip
EndIf
WaitKey
End
```
