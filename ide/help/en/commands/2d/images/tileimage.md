---
id: command.tileimage
kind: command
title: TileImage
symbol: TileImage
category: commands/2d/images
summary: Fills the current buffer with copies of an image, with mask.
compat: original
see: [command.tileblock]
aliases: [tile, repeat, background, scroll]
---

## Syntax

```blitz
TileImage image[, x][, y][, frame]
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| x, y | Optional. Offset of the pattern; change it each frame to scroll. Default 0. |
| frame | Optional. Frame number, from 0. Default 0. |

## Returns

Nothing. The image is repeated over the whole buffer, or its `Viewport`.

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
    TileImage ball, MilliSecs() / 20, 0
    Flip
Wend
End
```
