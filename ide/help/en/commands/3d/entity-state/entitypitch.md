---
id: command.entitypitch
kind: command
title: EntityPitch
symbol: EntityPitch
category: commands/3d/entity-state
summary: Returns the pitch angle of an entity in degrees, relative to its parent or in the world.
compat: original
see: [command.entitypitch, command.entityyaw, command.entityroll, command.rotateentity]
aliases: [angle, rotation, pitch angle, heading]
---

## Syntax

```blitz
angle# = EntityPitch(entity[, global])
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| global | Optional. `False` (default): the angle relative to the parent. `True`: the angle in the world. |

## Returns

The rotation around the x axis in degrees. Tilting the front down is positive.

The value is read back from the current rotation, not from the numbers that were set: it lies between -180 and 180, so after `RotateEntity e, 0, 370, 0` the yaw is 10. Pitch stays between -90 and 90; a pitch beyond that is expressed by turning yaw and roll by 180 degrees instead.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cone = CreateCone()
PositionEntity cone, 0, 0, 5
While Not KeyHit(1)
    TurnEntity cone, 0.3, 0.7, 0.2
    RenderWorld
    Text 10, 10, "Pitch " + Int(EntityPitch(cone)) + "  Yaw " + Int(EntityYaw(cone)) + "  Roll " + Int(EntityRoll(cone))
    Flip
Wend
End
```
