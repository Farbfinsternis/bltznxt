---
id: command.handleimage
kind: command
title: HandleImage
symbol: HandleImage
category: commands/2d/images
summary: Sets the point of an image that lies at x, y when it is drawn.
compat: original
see: [command.midhandle, command.imagexhandle, command.automidhandle]
aliases: [hotspot, pivot, anchor, origin of sprite]
---

## Syntax

```blitz
HandleImage image, x, y
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| x, y | The point inside the image, from its top left corner. |

## Returns

Nothing. Applies to all frames and to drawing, `GrabImage` and the collision commands. The handle is 0, 0 at the start.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
ball = CreateImage(32, 32)
SetBuffer ImageBuffer(ball)
Color 255, 200, 0 : Oval 0, 0, 32, 32
SetBuffer BackBuffer()
HandleImage ball, 16, 32   ; bottom centre
Line 0, 200, 639, 200
DrawImage ball, 320, 200
Flip
WaitKey
End
```
