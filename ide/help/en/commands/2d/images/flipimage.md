---
id: command.flipimage
kind: command
title: FlipImage
symbol: FlipImage
category: commands/2d/images
summary: Turns an image frame upside down.
compat: new
see: [command.mirrorimage]
aliases: [flip vertical]
---

## Syntax

```blitz
FlipImage image[, frame]
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| frame | Optional. Frame number, from 0. Default 0. |

## Returns

Nothing. The pixels of the frame are swapped top to bottom.

## Differences to Blitz3D

Blitz3D does not have `FlipImage`; there you use `ScaleImage image, 1, -1`.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
ball = CreateImage(32, 32)
SetBuffer ImageBuffer(ball)
Color 255, 200, 0 : Oval 0, 0, 32, 32
SetBuffer BackBuffer()
FlipImage ball
DrawImage ball, 100, 100
Flip
WaitKey
End
```
