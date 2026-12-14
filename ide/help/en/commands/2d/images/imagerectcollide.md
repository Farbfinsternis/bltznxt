---
id: command.imagerectcollide
kind: command
title: ImageRectCollide
symbol: ImageRectCollide
category: commands/2d/images
summary: Returns 1 if visible pixels of an image lie in a rectangle.
compat: original
see: [command.imagerectoverlap, command.imagescollide]
aliases: [pixel collision, area test]
---

## Syntax

```blitz
hit = ImageRectCollide(image, x, y, frame, rect_x, rect_y, rect_width, rect_height)
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| x, y | Position of the handle of the image; see `HandleImage`. |
| frame | Frame of the image. |
| rect_x, rect_y | Top left corner of the rectangle. |
| rect_width, rect_height | Size of the rectangle. |

## Returns

1 if at least one pixel of the image that is not in the mask colour lies in the rectangle, otherwise 0.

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
    If ImageRectCollide(ball, MouseX(), MouseY(), 0, 300, 200, 100, 50) Then Text 10, 10, "Touch"
    Flip
Wend
End
```
