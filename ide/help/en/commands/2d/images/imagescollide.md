---
id: command.imagescollide
kind: command
title: ImagesCollide
symbol: ImagesCollide
category: commands/2d/images
summary: Returns 1 if two images touch with visible pixels.
compat: original
see: [command.imagesoverlap, command.imagerectcollide]
aliases: [pixel perfect collision, hit test]
---

## Syntax

```blitz
hit = ImagesCollide(image1, x1, y1, frame1, image2, x2, y2, frame2)
```

## Parameters

| Parameter | Description |
|---|---|
| image1, x1, y1 | The first image and where its handle is. |
| frame1 | Frame of the first image. |
| image2, x2, y2 | The second image and where its handle is. |
| frame2 | Frame of the second image. |

## Returns

1 if at least one pixel of both images that is not in the mask colour lies on the same spot, otherwise 0.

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
    DrawImage ball, 300, 200
    DrawImage ball, MouseX(), MouseY()
    If ImagesCollide(ball, 300, 200, 0, ball, MouseX(), MouseY(), 0) Then Text 10, 10, "Hit"
    Flip
Wend
End
```
