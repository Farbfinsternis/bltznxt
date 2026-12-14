---
id: command.midhandle
kind: command
title: MidHandle
symbol: MidHandle
category: commands/2d/images
summary: Puts the handle of an image in its middle.
compat: original
see: [command.handleimage, command.automidhandle]
aliases: [centre handle, hotspot]
---

## Syntax

```blitz
MidHandle image
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |

## Returns

Nothing. Same as `HandleImage image, ImageWidth(image) / 2, ImageHeight(image) / 2`.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
ball = CreateImage(32, 32)
SetBuffer ImageBuffer(ball)
Color 255, 200, 0 : Oval 0, 0, 32, 32
SetBuffer BackBuffer()
MidHandle ball
While Not KeyHit(1)
    Cls
    DrawImage ball, MouseX(), MouseY()   ; centred on the mouse
    Flip
Wend
End
```
