---
id: command.entitycollided
kind: command
title: EntityCollided
symbol: EntityCollided
category: commands/3d/entity-collision
summary: Returns the entity of a given collision type that an entity collided with in the last UpdateWorld.
compat: original
see: [command.countcollisions, command.collisionentity, command.entitytype]
aliases: [hit by, touched, check collision]
---

## Syntax

```blitz
other = EntityCollided(entity, type)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| type | The collision type to look for. |

## Returns

The first entity of that type in the collision list of `entity`, or 0.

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
    If EntityCollided(ball, 2) Then Text 10, 10, "Touching the wall"
    Flip
Wend
End
```
