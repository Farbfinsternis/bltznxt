---
id: command.drawimageellipse
kind: command
title: DrawImageEllipse
symbol: DrawImageEllipse
category: commands/2d/images
summary: Draws an image cut to a rectangle around a point.
compat: new
see: [command.drawimage]
aliases: [clip image]
---

## Syntax

```blitz
DrawImageEllipse image, x, y, rx, ry[, frame]
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| x, y | Position of the handle of the image; see `HandleImage`. |
| rx, ry | Half width and half height of the area around x, y that the image is cut to. |
| frame | Optional. Frame number, from 0. Default 0. |

## Returns

Nothing. Draws onto the screen only, not into an image buffer. Despite the name, the area is a rectangle.

## Differences to Blitz3D

Blitz3D does not have `DrawImageEllipse`.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
ball = CreateImage(32, 32)
SetBuffer ImageBuffer(ball)
Color 255, 200, 0 : Oval 0, 0, 32, 32
SetBuffer BackBuffer()
DrawImageEllipse ball, 100, 100, 8, 8
Flip
WaitKey
End
```
