---
id: command.imagebuffer
kind: command
title: ImageBuffer
symbol: ImageBuffer
category: commands/2d/images
summary: Returns the buffer of an image frame, to draw into it.
compat: original
see: [command.setbuffer, command.createimage]
aliases: [draw into image, image canvas]
---

## Syntax

```blitz
buffer = ImageBuffer(image[, frame])
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| frame | Optional. Frame number, from 0. Default 0. |

## Returns

The buffer of the frame, for [SetBuffer](help:command.setbuffer), the pixel commands, `CopyRect` and `SaveBuffer`. 0 for an invalid image.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
img = CreateImage(64, 64, 2)
SetBuffer ImageBuffer(img, 0) : Color 255, 0, 0 : Rect 0, 0, 64, 64
SetBuffer ImageBuffer(img, 1) : Color 0, 0, 255 : Rect 0, 0, 64, 64
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    DrawImage img, 300, 200, (MilliSecs() / 500) Mod 2
    Flip
Wend
End
```
