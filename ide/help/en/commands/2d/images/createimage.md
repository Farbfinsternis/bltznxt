---
id: command.createimage
kind: command
title: CreateImage
symbol: CreateImage
category: commands/2d/images
summary: Creates an empty image to draw into.
compat: original
see: [command.imagebuffer, command.grabimage, command.freeimage]
aliases: [new image, blank image, offscreen]
---

## Syntax

```blitz
image = CreateImage(width, height[, frames])
```

## Parameters

| Parameter | Description |
|---|---|
| width, height | Size in pixels. |
| frames | Optional. Number of frames. Default 1. |

## Returns

The image, filled with black and therefore invisible until something is drawn into it. Draw into it with `SetBuffer ImageBuffer(image)` or fill it with [GrabImage](help:command.grabimage). Returns 0 for a size of 0 or less.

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
