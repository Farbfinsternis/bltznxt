---
id: command.countcollisions
kind: command
title: CountCollisions
symbol: CountCollisions
category: commands/3d/entity-collision
summary: Returns how many collisions an entity had in the last UpdateWorld.
compat: original
see: [command.collisionentity, command.collisionx, command.entitycollided, command.updateworld]
aliases: [number of hits, touching]
---

## Syntax

```blitz
count = CountCollisions(entity)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |

## Returns

The number of collisions, 0 if none. Read the single collisions with `CollisionX`, `CollisionNX`, `CollisionEntity` and the other `Collision` commands, numbered from 1. An entity that was hit is listed as well, with the moving entity as `CollisionEntity`.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
PositionEntity cam, 0, 8, -8 : RotateEntity cam, 45, 0, 0
ball = CreateSphere() : EntityType ball, 1
wall = CreateCube() : PositionEntity wall, 0, 0, 6 : ScaleEntity wall, 4, 1, 0.5 : EntityType wall, 2
Collisions 1, 2, 2, 2
While Not KeyHit(1)
    MoveEntity ball, (KeyDown(205) - KeyDown(203)) * 0.1, 0, (KeyDown(200) - KeyDown(208)) * 0.1
    UpdateWorld
    RenderWorld
    Text 10, 10, "Collisions: " + CountCollisions(ball)
    Flip
Wend
End
```
