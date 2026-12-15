---
id: command.renderworld
kind: command
title: RenderWorld
symbol: RenderWorld
category: commands/3d/global
summary: Draws the 3D scene into the current buffer.
compat: changed
see: [command.updateworld, command.createcamera, command.flip, command.captureworld]
aliases: [render, draw 3d, frame]
---

## Syntax

```blitz
RenderWorld [tween#]
```

## Parameters

| Parameter | Description |
|---|---|
| tween# | Optional. In Blitz3D a blend between the state of `CaptureWorld` (0) and the current one (1); BLTZNXT ignores it. |

## Returns

Nothing. Each camera draws its view into its viewport, in the order the cameras were created. Draw 2D on top afterwards and finish with `Flip`.

## Differences to Blitz3D

Render tweening is not supported: `RenderWorld` always draws the current state, so programs with fixed-rate tweening run, but move in steps of their update rate.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
While Not KeyHit(1)
    TurnEntity cube, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
