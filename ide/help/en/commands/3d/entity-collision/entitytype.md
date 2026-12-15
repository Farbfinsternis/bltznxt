---
id: command.entitytype
kind: command
title: EntityType
symbol: EntityType
category: commands/3d/entity-collision
summary: Sets the collision type of an entity, the number that Collisions rules refer to.
compat: original
see: [command.collisions, command.getentitytype, command.entityradius, command.entitybox, command.updateworld]
aliases: [collision group, collision layer, collide]
---

## Syntax

```blitz
EntityType entity, collision_type[, recursive]
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| collision_type | A number from 0 to 999. 0 (the default) takes no part in collisions. |
| recursive | Optional. True gives all children, grandchildren and so on the same type. Default False. |

## Returns

Nothing. The rules of `Collisions` say which types collide with which and how. Setting a type also resets the entity like `ResetEntity`, so it does not slide from an old position. Moving entities usually get an `EntityRadius`; what they bump into needs a matching shape: a sphere, a box (`EntityBox`) or its triangles.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity. Runtime error `EntityType ID must be in the range 0...999` for other types.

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
    Flip
Wend
End
```
