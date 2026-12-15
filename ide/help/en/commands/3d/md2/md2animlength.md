---
id: command.md2animlength
kind: command
title: MD2AnimLength
symbol: MD2AnimLength
category: commands/3d/md2
summary: Returns the number of frames of an MD2 model.
compat: original
see: [command.animatemd2, command.md2animtime]
aliases: [md2 frames]
---

## Syntax

```blitz
frames = MD2AnimLength(md2)
```

## Parameters

| Parameter | Description |
|---|---|
| md2 | A model from `LoadMD2`. |

## Returns

The number of frames in the file.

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
RenderWorld
Text 10, 10, MD2AnimLength(knight) + " frames"
Flip
WaitKey
End
```
