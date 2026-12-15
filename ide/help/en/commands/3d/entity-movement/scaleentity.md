---
id: command.scaleentity
kind: command
title: ScaleEntity
symbol: ScaleEntity
category: commands/3d/entity-movement
summary: Sets the size of an entity along its x, y and z axis.
compat: original
see: [command.scalemesh, command.fitmesh, command.positionentity]
aliases: [resize, size, stretch, grow]
---

## Syntax

```blitz
ScaleEntity entity, x_scale#, y_scale#, z_scale#[, global]
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| x_scale#, y_scale#, z_scale# | Factor per axis. 1 is the original size, 2 doubles it, a negative value mirrors the entity. |
| global | Optional. `False` (default): the factors multiply with the scale of the parent. `True`: they are the size in the world, the scale of the parents is divided out. |

## Returns

Nothing. The scale replaces the previous one, it does not add up. Children grow along. The mesh data stays unchanged; to change it for good, use [ScaleMesh](help:command.scalemesh). The collision radius set with `EntityRadius` does not grow with the scale.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
ball = CreateSphere(16)
PositionEntity ball, 0, 0, 6
While Not KeyHit(1)
    s# = 1 + Sin(MilliSecs() / 5.0) * 0.5
    ScaleEntity ball, s, 1 / s, 1
    RenderWorld
    Flip
Wend
End
```
