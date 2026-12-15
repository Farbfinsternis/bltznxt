---
id: command.entityradius
kind: command
title: EntityRadius
symbol: EntityRadius
category: commands/3d/entity-collision
summary: Sets the size of the collision sphere or ellipsoid of an entity.
compat: original
see: [command.entitytype, command.entitybox, command.collisions, command.entitypickmode]
aliases: [collision radius, ellipsoid, player size]
---

## Syntax

```blitz
EntityRadius entity, x_radius#[, y_radius#]
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| x_radius# | Radius across, along the x and z axes. Default 1. |
| y_radius# | Optional. Radius up and down. 0 or left out: the same as `x_radius#`, a sphere. A larger value gives an upright ellipsoid, the usual shape for a walking player. |

## Returns

Nothing. A moving entity collides as this sphere or ellipsoid. As a target it is used by `Collisions` method 1, and by `EntityPickMode` mode 1 (sphere, with `x_radius#`). The scale of the entity does not change it.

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
EntityRadius ball, 1
While Not KeyHit(1)
    MoveEntity ball, (KeyDown(205) - KeyDown(203)) * 0.1, 0, (KeyDown(200) - KeyDown(208)) * 0.1
    UpdateWorld
    RenderWorld
    Flip
Wend
End
```
