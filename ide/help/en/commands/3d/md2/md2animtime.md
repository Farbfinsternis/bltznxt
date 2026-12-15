---
id: command.md2animtime
kind: command
title: MD2AnimTime
symbol: MD2AnimTime
category: commands/3d/md2
summary: Returns the current frame of an MD2 model.
compat: original
see: [command.animatemd2, command.md2animlength]
aliases: [md2 frame]
---

## Syntax

```blitz
frame# = MD2AnimTime(md2)
```

## Parameters

| Parameter | Description |
|---|---|
| md2 | A model from `LoadMD2`. |

## Returns

The current frame as a float, counted in the whole file.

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
AnimateMD2 knight, 1, 0.2
While Not KeyHit(1)
    UpdateWorld
    RenderWorld
    Text 10, 10, "Frame " + MD2AnimTime(knight)
    Flip
Wend
End
```
