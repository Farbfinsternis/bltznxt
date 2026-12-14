---
id: command.drawblock
kind: command
title: DrawBlock
symbol: DrawBlock
category: commands/2d/images
summary: Draws an image including the pixels in the mask colour.
compat: original
see: [command.drawimage]
aliases: [draw solid, opaque, background tile]
---

## Syntax

```blitz
DrawBlock image, x, y[, frame]
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| x, y | Position of the handle of the image; see `HandleImage`. |
| frame | Optional. Frame number, from 0. Default 0. |

## Returns

Nothing. Like [DrawImage](help:command.drawimage), but the mask is ignored: every pixel is copied. Faster for backgrounds.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
ball = CreateImage(32, 32)
SetBuffer ImageBuffer(ball)
Color 255, 200, 0 : Oval 0, 0, 32, 32
SetBuffer BackBuffer()
DrawImage ball, 100, 100
DrawBlock ball, 200, 100
Flip
WaitKey
End
```
