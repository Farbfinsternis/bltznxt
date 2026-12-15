---
id: command.translateentity
kind: command
title: TranslateEntity
symbol: TranslateEntity
category: commands/3d/entity-movement
summary: Moves an entity along the axes of its parent or of the world, ignoring its own rotation.
compat: original
see: [command.moveentity, command.positionentity, command.updateworld]
aliases: [shift, offset, gravity, slide]
---

## Syntax

```blitz
TranslateEntity entity, x#, y#, z#[, global]
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| x#, y#, z# | The distance to move. |
| global | Optional. `False` (default): along the axes of the parent. `True`: along the world axes. Without a parent both are the same. |

## Returns

Nothing. Unlike [MoveEntity](help:command.moveentity) the rotation of the entity does not matter: `TranslateEntity e, 0, -0.1, 0` always moves straight down, which suits gravity.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

The cube is turned, but still falls straight down.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube()
PositionEntity cube, 0, 4, 10
TurnEntity cube, 30, 40, 0
While Not KeyHit(1)
    If EntityY(cube) > -4 Then TranslateEntity cube, 0, -0.03, 0
    RenderWorld
    Flip
Wend
End
```
