---
id: command.md2animating
kind: command
title: MD2Animating
symbol: MD2Animating
category: commands/3d/md2
summary: Returns 1 if an MD2 model is animating.
compat: original
see: [command.animatemd2, command.md2animtime]
aliases: [md2 playing]
---

## Syntax

```blitz
playing = MD2Animating(md2)
```

## Parameters

| Parameter | Description |
|---|---|
| md2 | A model from `LoadMD2`. |

## Returns

1 while an animation or transition runs, otherwise 0.

## Errors

Runtime error `Entity does not exist` if `md2` is not valid, `Entity is not a model` for a pivot, camera or light, and `Entity is not an MD2 Model` for another model.

## Example

Needs a Quake 2 model `knight.md2`.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
knight = LoadMD2("knight.md2")
If knight = 0 Then RuntimeError "Cannot load knight.md2"
PositionEntity knight, 0, 0, 80 : TurnEntity knight, 0, 90, 0
AnimateMD2 knight, 3, 0.2, 112, 122
While Not KeyHit(1)
    UpdateWorld
    RenderWorld
    If Not MD2Animating(knight) Then Text 10, 10, "Finished"
    Flip
Wend
End
```
