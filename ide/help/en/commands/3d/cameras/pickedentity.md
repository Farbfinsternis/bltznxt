---
id: command.pickedentity
kind: command
title: PickedEntity
symbol: PickedEntity
category: commands/3d/cameras
summary: Returns the entity hit by the last pick.
compat: original
see: [command.camerapick, command.linepick, command.entitypick]
aliases: [pick result]
---

## Syntax

```blitz
value = PickedEntity()
```

## Returns

The entity, or 0 if nothing was hit. It belongs to the last `CameraPick`, `LinePick` or `EntityPick`.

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
    Text 10, 10, "PickedEntity: " + PickedEntity()
    Flip
EndIf
WaitKey
End
```
