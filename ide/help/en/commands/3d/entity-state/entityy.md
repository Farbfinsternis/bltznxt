---
id: command.entityy
kind: command
title: EntityY
symbol: EntityY
category: commands/3d/entity-state
summary: Returns the Y coordinate of an entity, relative to its parent or in the world.
compat: original
see: [command.entityx, command.entityz, command.positionentity, command.entitydistance]
aliases: [position, coordinate, where, y position]
---

## Syntax

```blitz
value# = EntityY(entity[, global])
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| global | Optional. `False` (default): the coordinate in the space of the parent, as set with `PositionEntity`. `True`: the world coordinate. Without a parent both are the same. |

## Returns

The Y coordinate as a float. After `UpdateWorld` it already includes the movement caused by collisions.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube()
PositionEntity cube, 0, 0, 10
While Not KeyHit(1)
    If KeyDown(203) Then MoveEntity cube, -0.1, 0, 0
    If KeyDown(205) Then MoveEntity cube, 0.1, 0, 0
    If KeyDown(200) Then MoveEntity cube, 0, 0.1, 0
    If KeyDown(208) Then MoveEntity cube, 0, -0.1, 0
    RenderWorld
    Text 10, 10, "X " + EntityX(cube) + "  Y " + EntityY(cube) + "  Z " + EntityZ(cube)
    Flip
Wend
End
```
