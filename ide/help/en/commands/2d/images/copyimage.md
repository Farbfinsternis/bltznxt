---
id: command.copyimage
kind: command
title: CopyImage
symbol: CopyImage
category: commands/2d/images
summary: Makes an independent copy of an image.
compat: original
see: [command.createimage, command.freeimage]
aliases: [duplicate image, clone]
---

## Syntax

```blitz
copy = CopyImage(image)
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |

## Returns

A new image with the same frames, mask colour and handle; 0 for an invalid image. Changes to one do not affect the other.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
ball = CreateImage(32, 32)
SetBuffer ImageBuffer(ball)
Color 255, 200, 0 : Oval 0, 0, 32, 32
SetBuffer BackBuffer()
small = CopyImage(ball)
ScaleImage small, 0.5, 0.5
DrawImage ball, 100, 100
DrawImage small, 200, 100
Flip
WaitKey
End
```
