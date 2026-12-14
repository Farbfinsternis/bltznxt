---
id: command.imagerectoverlap
kind: command
title: ImageRectOverlap
symbol: ImageRectOverlap
category: commands/2d/images
summary: Returns 1 if the rectangle of an image overlaps a rectangle.
compat: original
see: [command.imagerectcollide, command.imagesoverlap]
aliases: [collision, bounding box]
---

## Syntax

```blitz
hit = ImageRectOverlap(image, x, y, rect_x, rect_y, rect_width, rect_height)
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| x, y | Position of the handle of the image; see `HandleImage`. |
| rect_x, rect_y | Top left corner of the rectangle. |
| rect_width, rect_height | Size of the rectangle. |

## Returns

1 if the rectangle around the image and the given rectangle overlap, otherwise 0.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
ball = CreateImage(32, 32)
SetBuffer ImageBuffer(ball)
Color 255, 200, 0 : Oval 0, 0, 32, 32
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    Rect 300, 200, 100, 50, False
    DrawImage ball, MouseX(), MouseY()
    If ImageRectOverlap(ball, MouseX(), MouseY(), 300, 200, 100, 50) Then Text 10, 10, "Inside"
    Flip
Wend
End
```
