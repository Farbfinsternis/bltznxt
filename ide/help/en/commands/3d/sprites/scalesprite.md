---
id: command.scalesprite
kind: command
title: ScaleSprite
symbol: ScaleSprite
category: commands/3d/sprites
summary: Sets the size of a sprite.
compat: original
see: [command.createsprite, command.handlesprite]
aliases: [sprite size]
---

## Syntax

```blitz
ScaleSprite sprite, x_scale#, y_scale#
```

## Parameters

| Parameter | Description |
|---|---|
| sprite | A sprite. |
| x_scale#, y_scale# | Half width and half height in units. Default 1, 1: the sprite is 2 units wide. |

## Returns

Nothing. Unlike `ScaleEntity` it works in view mode 1 too.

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
t# = 0
While Not KeyHit(1)
    t = t + 3
    ScaleSprite spr, 1 + Sin(t) * 0.5, 1 + Sin(t) * 0.5
    RenderWorld
    Flip
Wend
End
```
