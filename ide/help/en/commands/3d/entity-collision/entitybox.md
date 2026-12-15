---
id: command.entitybox
kind: command
title: EntityBox
symbol: EntityBox
category: commands/3d/entity-collision
summary: Sets the collision box of an entity.
compat: original
see: [command.entityradius, command.entitytype, command.collisions, command.entitypickmode]
aliases: [bounding box, collision box, hitbox]
---

## Syntax

```blitz
EntityBox entity, x#, y#, z#, width#, height#, depth#
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| x#, y#, z# | One corner of the box, in the coordinates of the entity. |
| width#, height#, depth# | Size of the box. Negative values extend it the other way. |

## Returns

Nothing. The default box runs from -1 to 1 on every axis, the size of `CreateCube`. The box is used by `Collisions` method 3 and `EntityPickMode` mode 3. It turns with the entity, but `ScaleEntity` does not change its size.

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
EntityBox wall, -4, -1, -0.5, 8, 2, 1
Collisions 1, 2, 3, 2
While Not KeyHit(1)
    MoveEntity ball, (KeyDown(205) - KeyDown(203)) * 0.1, 0, (KeyDown(200) - KeyDown(208)) * 0.1
    UpdateWorld
    RenderWorld
    Flip
Wend
End
```
