---
id: command.tformfilter
kind: command
title: TFormFilter
symbol: TFormFilter
category: commands/2d/images
summary: Turns smoothing on or off for ScaleImage, ResizeImage, RotateImage and TFormImage.
compat: original
see: [command.scaleimage, command.rotateimage]
aliases: [bilinear, smoothing, pixelated]
---

## Syntax

```blitz
TFormFilter enable
```

## Parameters

| Parameter | Description |
|---|---|
| enable | True mixes neighbouring pixels (smooth), False takes the nearest pixel (sharp edges, good for pixel art). |

## Returns

Nothing. On by default.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
ball = CreateImage(32, 32)
SetBuffer ImageBuffer(ball)
Color 255, 200, 0 : Oval 0, 0, 32, 32
SetBuffer BackBuffer()
TFormFilter False
sharp = CopyImage(ball) : ScaleImage sharp, 4, 4
TFormFilter True
smooth = CopyImage(ball) : ScaleImage smooth, 4, 4
DrawImage sharp, 50, 50
DrawImage smooth, 250, 50
Flip
WaitKey
End
```
