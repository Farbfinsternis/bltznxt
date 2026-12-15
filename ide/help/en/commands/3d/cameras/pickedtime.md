---
id: command.pickedtime
kind: command
title: PickedTime
symbol: PickedTime
category: commands/3d/cameras
summary: Returns how far along the pick line the hit lies.
compat: original
see: [command.camerapick, command.linepick, command.entitypick]
aliases: [pick result]
---

## Syntax

```blitz
value = PickedTime()
```

## Returns

A value from 0 (start of the line) to 1 (end of the line). It belongs to the last `CameraPick`, `LinePick` or `EntityPick`.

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
    Text 10, 10, "PickedTime: " + PickedTime()
    Flip
EndIf
WaitKey
End
```
