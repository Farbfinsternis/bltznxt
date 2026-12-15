---
id: command.positionentity
kind: command
title: PositionEntity
symbol: PositionEntity
category: commands/3d/entity-movement
summary: Places an entity at a position, relative to its parent or in the world.
compat: original
see: [command.moveentity, command.translateentity, command.entityx, command.resetentity]
aliases: [set position, place, teleport, location]
---

## Syntax

```blitz
PositionEntity entity, x#, y#, z#[, global]
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity: mesh, camera, light, pivot, sprite and so on. |
| x#, y#, z# | The new position. |
| global | Optional. `False` (default): the position is in the space of the parent. `True`: the position is in world coordinates. Without a parent both are the same. |

## Returns

Nothing. The rotation and the scale stay as they are. Children move along.

For an entity with an `EntityType` the jump counts as a movement at the next `UpdateWorld`, so a collision check runs along the way from the old to the new place. Call [ResetEntity](help:command.resetentity) after `PositionEntity` to jump without collisions.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube()
While Not KeyHit(1)
    PositionEntity cube, Sin(MilliSecs() / 10.0) * 3, 0, 8
    RenderWorld
    Flip
Wend
End
```
