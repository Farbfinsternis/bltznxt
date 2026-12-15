---
id: command.captureworld
kind: command
title: CaptureWorld
symbol: CaptureWorld
category: commands/3d/global
summary: Has no effect in BLTZNXT; it stored the state for render tweening.
compat: changed
see: [command.renderworld]
aliases: [tweening]
---

## Syntax

```blitz
CaptureWorld
```

## Returns

Nothing.

## Differences to Blitz3D

Blitz3D stored the positions of all entities so that `RenderWorld tween#` could blend between them. BLTZNXT does not support render tweening.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
CaptureWorld
While Not KeyHit(1)
    TurnEntity cube, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
