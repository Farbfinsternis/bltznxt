---
id: command.getentitytype
kind: command
title: GetEntityType
symbol: GetEntityType
category: commands/3d/entity-collision
summary: Returns the collision type of an entity.
compat: original
see: [command.entitytype, command.entitycollided]
aliases: [collision type]
---

## Syntax

```blitz
type = GetEntityType(entity)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |

## Returns

The type set with `EntityType`, or 0.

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
RenderWorld
Text 10, 10, "Ball " + GetEntityType(ball) + ", wall " + GetEntityType(wall)
Flip
WaitKey
End
```
