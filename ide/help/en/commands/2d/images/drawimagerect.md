---
id: command.drawimagerect
kind: command
title: DrawImageRect
symbol: DrawImageRect
category: commands/2d/images
summary: Draws a rectangular part of an image, with mask.
compat: original
see: [command.drawblockrect, command.drawimage]
aliases: [draw part, clip sprite, sub image]
---

## Syntax

```blitz
DrawImageRect image, x, y, rect_x, rect_y, rect_width, rect_height[, frame]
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

Nothing. Only the part is drawn, at x, y.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
ball = CreateImage(32, 32)
SetBuffer ImageBuffer(ball)
Color 255, 200, 0 : Oval 0, 0, 32, 32
SetBuffer BackBuffer()
DrawImageRect ball, 100, 100, 0, 0, 16, 32   ; left half
Flip
WaitKey
End
```
