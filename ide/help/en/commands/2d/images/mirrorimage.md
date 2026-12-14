---
id: command.mirrorimage
kind: command
title: MirrorImage
symbol: MirrorImage
category: commands/2d/images
summary: Mirrors an image frame left to right.
compat: new
see: [command.flipimage]
aliases: [flip horizontal, face left]
---

## Syntax

```blitz
MirrorImage image[, frame]
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| frame | Optional. Frame number, from 0. Default 0. |

## Returns

Nothing. The pixels of the frame are swapped left to right.

## Differences to Blitz3D

Blitz3D does not have `MirrorImage`; there you use `ScaleImage image, -1, 1`.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
ball = CreateImage(32, 32)
SetBuffer ImageBuffer(ball)
Color 255, 200, 0 : Oval 0, 0, 32, 32
SetBuffer BackBuffer()
MirrorImage ball
DrawImage ball, 100, 100
Flip
WaitKey
End
```
