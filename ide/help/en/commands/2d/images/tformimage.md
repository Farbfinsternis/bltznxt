---
id: command.tformimage
kind: command
title: TFormImage
symbol: TFormImage
category: commands/2d/images
summary: Transforms an image with a 2 x 2 matrix.
compat: original
see: [command.scaleimage, command.rotateimage, command.tformfilter]
aliases: [matrix, shear, skew, transform]
---

## Syntax

```blitz
TFormImage image, a#, b#, c#, d#
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| a#, b#, c#, d# | The matrix. A point x, y of the picture, counted from the handle, moves to `a * x + c * y`, `b * x + d * y`; the image grows to the box around the result. |

## Returns

Nothing. `ScaleImage`, `ResizeImage` and `RotateImage` are special cases of it. If a frame of the image is the current buffer, the current buffer becomes the front buffer, as in Blitz3D.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
ball = CreateImage(32, 32)
SetBuffer ImageBuffer(ball)
Color 255, 200, 0 : Oval 0, 0, 32, 32
SetBuffer BackBuffer()
TFormImage ball, 1, 0.5, 0, 1   ; shear
DrawImage ball, 100, 100
Flip
WaitKey
End
```
