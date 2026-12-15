---
id: command.rotateentity
kind: command
title: RotateEntity
symbol: RotateEntity
category: commands/3d/entity-movement
summary: Sets the rotation of an entity to fixed angles for pitch, yaw and roll.
compat: original
see: [command.turnentity, command.entitypitch, command.pointentity]
aliases: [set rotation, angle, orientation, heading]
---

## Syntax

```blitz
RotateEntity entity, pitch#, yaw#, roll#[, global]
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| pitch# | Angle in degrees around the x axis. Positive values tilt the front down. |
| yaw# | Angle in degrees around the y axis. Positive values turn to the left. |
| roll# | Angle in degrees around the z axis. Positive values tilt to the left. |
| global | Optional. `False` (default): the angles are relative to the parent. `True`: they are world angles. Without a parent both are the same. |

## Returns

Nothing. The rotation replaces the previous one; to turn by an amount use [TurnEntity](help:command.turnentity). The angles are applied in the order yaw, pitch, roll.

`EntityPitch`, `EntityYaw` and `EntityRoll` read the resulting rotation back, not the numbers given here: after `RotateEntity e, 0, 370, 0` the yaw is 10.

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
    RotateEntity cone, 0, 0, MouseX() - 320
    RenderWorld
    Text 10, 10, "Move the mouse left and right"
    Flip
Wend
End
```
