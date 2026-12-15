---
id: command.createpivot
kind: command
title: CreatePivot
symbol: CreatePivot
category: commands/3d/pivots
summary: Creates a pivot, an invisible entity used as a point or a parent.
compat: original
see: [command.entityparent, command.positionentity, command.createmesh]
aliases: [empty, null, dummy, group, anchor]
---

## Syntax

```blitz
pivot = CreatePivot([parent])
```

## Parameters

| Parameter | Description |
|---|---|
| parent | Optional. Parent entity; default 0. |

## Returns

The pivot at 0, 0, 0. It has a position, rotation and scale but nothing to draw. Use it to group entities, as a point to turn around, or as a target for `PointEntity`. It can have a collision type and radius.

## Errors

Runtime error `Parent entity does not exist` if `parent` is not 0 and not valid.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
center = CreatePivot() : PositionEntity center, 0, 0, 6
moon = CreateSphere(12, center) : PositionEntity moon, 2, 0, 0
While Not KeyHit(1)
    TurnEntity center, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
