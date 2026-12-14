---
id: command.drawimage
kind: command
title: DrawImage
symbol: DrawImage
category: commands/2d/images
summary: Draws an image; pixels in the mask colour stay transparent.
compat: original
see: [command.drawblock, command.maskimage, command.handleimage]
aliases: [draw sprite, blit, show image]
---

## Syntax

```blitz
DrawImage image, x, y[, frame]
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| x, y | Position of the handle of the image; see `HandleImage`. |
| frame | Optional. Frame number, from 0. Default 0. |

## Returns

Nothing. Draws into the current buffer; `Origin` and `Viewport` apply. Pixels in the mask colour, black by default, are left out. An image with an alpha channel (PNG) is blended.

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
    DrawImage ball, MouseX(), MouseY()
    Flip
Wend
End
```
