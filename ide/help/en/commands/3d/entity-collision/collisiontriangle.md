---
id: command.collisiontriangle
kind: command
title: CollisionTriangle
symbol: CollisionTriangle
category: commands/3d/entity-collision
summary: Returns the triangle hit in a collision.
compat: original
see: [command.countcollisions, command.collisionentity, command.collisionx, command.collisionnx]
aliases: [collision info, contact point]
---

## Syntax

```blitz
value = CollisionTriangle(entity, collision_index)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| collision_index | Number of the collision, from 1 to `CountCollisions(entity)`. |

## Returns

The index of the triangle within `CollisionSurface`, as used by `TriangleVertex`. 0 if no mesh triangle was hit.

## Errors

Runtime error `Entity does not exist` if `entity` is not valid, and `Collision index out of range` if `collision_index` is less than 1 or greater than `CountCollisions(entity)`.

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
    If CountCollisions(ball) Then Text 10, 10, "CollisionTriangle: " + CollisionTriangle(ball, 1)
    Flip
Wend
End
```
