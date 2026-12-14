---
id: command.drawblockrect
kind: command
title: DrawBlockRect
symbol: DrawBlockRect
category: commands/2d/images
summary: Draws a rectangular part of an image without mask.
compat: original
see: [command.drawimagerect, command.drawblock]
aliases: [draw part, tile from sheet]
---

## Syntax

```blitz
DrawBlockRect image, x, y, rect_x, rect_y, rect_width, rect_height[, frame]
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| x, y | Position of the handle of the image; see `HandleImage`. |
| rect_x, rect_y | Top left corner of the part inside the image. |
| rect_width, rect_height | Size of the part. |
| frame | Optional. Frame number, from 0. Default 0. |

## Returns

Nothing. Like [DrawImageRect](help:command.drawimagerect), but every pixel is copied.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
ball = CreateImage(32, 32)
SetBuffer ImageBuffer(ball)
Color 255, 200, 0 : Oval 0, 0, 32, 32
SetBuffer BackBuffer()
DrawBlockRect ball, 100, 100, 0, 0, 32, 16   ; top half
Flip
WaitKey
End
```
