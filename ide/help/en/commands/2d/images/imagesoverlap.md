---
id: command.imagesoverlap
kind: command
title: ImagesOverlap
symbol: ImagesOverlap
category: commands/2d/images
summary: Returns 1 if the rectangles of two images overlap.
compat: original
see: [command.imagescollide, command.rectsoverlap]
aliases: [collision, bounding box, hit test]
---

## Syntax

```blitz
hit = ImagesOverlap(image1, x1, y1, image2, x2, y2)
```

## Parameters

| Parameter | Description |
|---|---|
| image1, x1, y1 | The first image and where its handle is. |
| image2, x2, y2 | The second image and where its handle is. |

## Returns

1 if the rectangles around the two images overlap, otherwise 0. Fast, but transparent corners count; for an exact test use [ImagesCollide](help:command.imagescollide).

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
    If ImagesOverlap(ball, 300, 200, ball, MouseX(), MouseY()) Then Text 10, 10, "Overlap"
    Flip
Wend
End
```
