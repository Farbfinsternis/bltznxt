---
id: command.aligntovector
kind: command
title: AlignToVector
symbol: AlignToVector
category: commands/3d/entity-movement
summary: Turns one axis of an entity towards a direction, fully or a part of the way.
compat: original
see: [command.pointentity, command.collisionnx, command.pickednx]
aliases: [align, normal, slope, smooth turn]
---

## Syntax

```blitz
AlignToVector entity, vector_x#, vector_y#, vector_z#, axis[, rate#]
```

## Parameters

| Parameter | Description |
|---|---|
| entity | The entity to turn. |
| vector_x#, vector_y#, vector_z# | The direction in world coordinates. The length does not matter; a vector of length 0 does nothing. |
| axis | The axis of the entity to align: 1 = x, 2 = y, 3 = z. |
| rate# | Optional. How much of the way to turn, from 0 (not at all) to 1 (fully, the default). Small values give a smooth turn over several frames. |

## Returns

Nothing. The entity turns on the shortest way, so the rest of its rotation stays as far as possible. A typical use is to stand a figure upright on a slope: align axis 2 to the normal from `CollisionNX`, `CollisionNY` and `CollisionNZ`.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

The cone turns its tip (y axis) smoothly towards the mouse.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cone = CreateCone()
PositionEntity cone, 0, 0, 6
While Not KeyHit(1)
    AlignToVector cone, MouseX() - 320, 240 - MouseY(), 0, 2, 0.1
    RenderWorld
    Flip
Wend
End
```
