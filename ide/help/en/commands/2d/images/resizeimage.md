---
id: command.resizeimage
kind: command
title: ResizeImage
symbol: ResizeImage
category: commands/2d/images
summary: Scales an image to a given size.
compat: original
see: [command.scaleimage]
aliases: [resize, stretch]
---

## Syntax

```blitz
ResizeImage image, width#, height#
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| width#, height# | The new size in pixels. |

## Returns

Nothing. Like [ScaleImage](help:command.scaleimage) with the factors that give this size.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
ball = CreateImage(32, 32)
SetBuffer ImageBuffer(ball)
Color 255, 200, 0 : Oval 0, 0, 32, 32
SetBuffer BackBuffer()
ResizeImage ball, 100, 20
DrawImage ball, 100, 100
Flip
WaitKey
End
```
