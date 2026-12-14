---
id: command.scaleimage
kind: command
title: ScaleImage
symbol: ScaleImage
category: commands/2d/images
summary: Scales an image by a factor.
compat: original
see: [command.resizeimage, command.rotateimage, command.tformfilter]
aliases: [zoom, enlarge, shrink]
---

## Syntax

```blitz
ScaleImage image, xscale#, yscale#
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| xscale#, yscale# | Factors; 2 doubles the size, 0.5 halves it, a negative value mirrors. |

## Returns

Nothing. The pixels of all frames are recalculated: `ImageWidth` and `ImageHeight` report the new size and every further call works on the result. With [TFormFilter](help:command.tformfilter) on, the pixels are smoothed.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
ball = CreateImage(32, 32)
SetBuffer ImageBuffer(ball)
Color 255, 200, 0 : Oval 0, 0, 32, 32
SetBuffer BackBuffer()
big = CopyImage(ball)
ScaleImage big, 3, 3
DrawImage ball, 50, 50
DrawImage big, 150, 50
Flip
WaitKey
End
```
