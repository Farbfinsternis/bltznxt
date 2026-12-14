---
id: command.tileblock
kind: command
title: TileBlock
symbol: TileBlock
category: commands/2d/images
summary: Fills the current buffer with copies of an image, without mask.
compat: original
see: [command.tileimage]
aliases: [tile, repeat, background]
---

## Syntax

```blitz
TileBlock image[, x][, y][, frame]
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| x, y | Optional. Offset of the pattern. Default 0. |
| frame | Optional. Frame number, from 0. Default 0. |

## Returns

Nothing. Like [TileImage](help:command.tileimage), but every pixel is copied; good for backgrounds.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
ball = CreateImage(32, 32)
SetBuffer ImageBuffer(ball)
Color 255, 200, 0 : Oval 0, 0, 32, 32
SetBuffer BackBuffer()
TileBlock ball
Flip
WaitKey
End
```
