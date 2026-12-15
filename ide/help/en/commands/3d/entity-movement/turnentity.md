---
id: command.turnentity
kind: command
title: TurnEntity
symbol: TurnEntity
category: commands/3d/entity-movement
summary: Turns an entity by an amount around its own axes or the world axes.
compat: original
see: [command.rotateentity, command.moveentity, command.entityyaw]
aliases: [spin, rotate by, steer]
---

## Syntax

```blitz
TurnEntity entity, pitch#, yaw#, roll#[, global]
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| pitch#, yaw#, roll# | The change in degrees around the x, y and z axis. |
| global | Optional. `False` (default): turn around the entity's own axes. `True`: turn around the world axes. |

## Returns

Nothing. The turn is added to the current rotation. Around its own axes the entity behaves like a plane: after a pitch up, a yaw turns around the tilted up axis. Several calls are therefore not the same as adding the angles and calling [RotateEntity](help:command.rotateentity) once.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube()
PositionEntity cube, 0, 0, 5
While Not KeyHit(1)
    TurnEntity cube, 0.5, 1, 0
    RenderWorld
    Flip
Wend
End
```
