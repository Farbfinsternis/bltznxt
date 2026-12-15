---
id: command.pointentity
kind: command
title: PointEntity
symbol: PointEntity
category: commands/3d/entity-movement
summary: Turns an entity so that it faces another entity.
compat: original
see: [command.aligntovector, command.deltayaw, command.rotateentity]
aliases: [look at, face, aim, target]
---

## Syntax

```blitz
PointEntity entity, target[, roll#]
```

## Parameters

| Parameter | Description |
|---|---|
| entity | The entity to turn. |
| target | The entity to look at. Its world position counts. |
| roll# | Optional. The roll angle in degrees after turning, default 0. |

## Returns

Nothing. Afterwards the z axis of `entity` points to `target`; the rotation is set in world space. To face a point without an entity, place a pivot there with `CreatePivot` and point at it.

## Errors

Runtime error `Entity does not exist` if `entity` or `target` is not a valid entity.

## Example

The camera follows the moving cube.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube()
ground = CreatePlane()
PositionEntity ground, 0, -1, 0
EntityColor ground, 60, 120, 60
While Not KeyHit(1)
    t# = MilliSecs() / 20.0
    PositionEntity cube, Sin(t) * 8, 0, 10 + Cos(t) * 5
    PointEntity cam, cube
    RenderWorld
    Flip
Wend
End
```
