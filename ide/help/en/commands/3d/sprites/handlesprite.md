---
id: command.handlesprite
kind: command
title: HandleSprite
symbol: HandleSprite
category: commands/3d/sprites
summary: Sets the point of a sprite that sits at its position.
compat: original
see: [command.scalesprite, command.rotatesprite]
aliases: [sprite origin, pivot, anchor]
---

## Syntax

```blitz
HandleSprite sprite, x_handle#, y_handle#
```

## Parameters

| Parameter | Description |
|---|---|
| sprite | A sprite. |
| x_handle#, y_handle# | From -1 to 1 across the sprite: 0, 0 is the centre (default), 0, -1 the middle of the bottom edge. |

## Returns

Nothing. A tree sprite with the handle at its bottom stands on the ground at its position.

## Errors

Runtime error `Entity does not exist` if `sprite` is not valid, `Entity is not a model` for a pivot, camera or light, and `Entity is not a sprite` for another model.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
spr = CreateSprite() : PositionEntity spr, 0, 0, 4
EntityColor spr, 255, 200, 0
HandleSprite spr, 0, -1
a# = 0
While Not KeyHit(1)
    a = a + 2
    RotateSprite spr, a   ; turns around the bottom edge
    RenderWorld
    Flip
Wend
End
```
