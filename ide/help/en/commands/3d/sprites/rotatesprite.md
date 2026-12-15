---
id: command.rotatesprite
kind: command
title: RotateSprite
symbol: RotateSprite
category: commands/3d/sprites
summary: Turns a sprite within its own plane.
compat: original
see: [command.createsprite, command.scalesprite]
aliases: [spin sprite, roll]
---

## Syntax

```blitz
RotateSprite sprite, angle#
```

## Parameters

| Parameter | Description |
|---|---|
| sprite | A sprite. |
| angle# | The angle in degrees, counterclockwise. |

## Returns

Nothing. In view mode 1 `RotateEntity` has no effect; use this instead.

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
ScaleSprite spr, 1, 0.3
a# = 0
While Not KeyHit(1)
    a = a + 2
    RotateSprite spr, a
    RenderWorld
    Flip
Wend
End
```
