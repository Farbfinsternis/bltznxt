---
id: command.spriteviewmode
kind: command
title: SpriteViewMode
symbol: SpriteViewMode
category: commands/3d/sprites
summary: Sets how a sprite turns toward the camera.
compat: original
see: [command.createsprite, command.rotatesprite]
aliases: [billboard mode, upright, fixed]
---

## Syntax

```blitz
SpriteViewMode sprite, view_mode
```

## Parameters

| Parameter | Description |
|---|---|
| sprite | A sprite. |
| view_mode | 1 = always faces the camera, its own rotation and `ScaleEntity` are ignored (default); 2 = fixed: uses its own rotation like a flat square, invisible from behind; 3 = upright: turns only around its own y axis toward the camera, for trees; 4 = upright, following only the turning of the camera. |

## Returns

Nothing.

## Errors

Runtime error `Entity does not exist` if `sprite` is not valid, `Entity is not a model` for a pivot, camera or light, and `Entity is not a sprite` for another model.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
PositionEntity cam, 0, 4, -6 : RotateEntity cam, 35, 0, 0
For i = 0 To 4
    tree = CreateSprite() : ScaleSprite tree, 0.5, 1.5
    PositionEntity tree, i * 1.5 - 3, 0, 0 : EntityColor tree, 0, 160, 0
    SpriteViewMode tree, 3
Next
While Not KeyHit(1)
    TurnEntity cam, 0, 0.3, 0
    RenderWorld
    Flip
Wend
End
```
