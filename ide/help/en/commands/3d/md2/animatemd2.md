---
id: command.animatemd2
kind: command
title: AnimateMD2
symbol: AnimateMD2
category: commands/3d/md2
summary: Plays a range of frames of an MD2 model.
compat: original
see: [command.loadmd2, command.md2animating, command.md2animtime]
aliases: [md2 animation, play frames]
---

## Syntax

```blitz
AnimateMD2 md2[, mode][, speed#][, first_frame][, last_frame][, transition#]
```

## Parameters

| Parameter | Description |
|---|---|
| md2 | A model from `LoadMD2`. |
| mode | Optional. 0 = stop, 1 = loop (default), 2 = ping-pong, 3 = once. |
| speed# | Optional. Frames per `UpdateWorld` step. Default 1. |
| first_frame, last_frame | Optional. The range, default the whole animation; values beyond the file are clamped. |
| transition# | Optional. Steps to blend from the present pose. Default 0. |

## Returns

Nothing. Between two frames the vertices are blended smoothly. Quake 2 models keep their moves one after the other, for example frames 0 to 39 standing, 40 to 45 running.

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
AnimateMD2 knight, 1, 0.2, 40, 45
While Not KeyHit(1)
    UpdateWorld
    RenderWorld
    Flip
Wend
End
```
