---
id: command.loadanimimage
kind: command
title: LoadAnimImage
symbol: LoadAnimImage
category: commands/2d/images
summary: Loads a picture file of equally sized cells as an image with several frames.
compat: original
see: [command.loadimage, command.drawimage]
aliases: [sprite sheet, animation strip, tiles, frames]
---

## Syntax

```blitz
image = LoadAnimImage(bmpfile$, cellwidth, cellheight, first, count)
```

## Parameters

| Parameter | Description |
|---|---|
| bmpfile$ | A picture file, as for `LoadImage`. |
| cellwidth, cellheight | Size of one cell in pixels. |
| first | Number of the first cell to load, from 0. Cells are counted left to right, then top to bottom. |
| count | Number of cells to load; they become frames 0 to count - 1. |

## Returns

The image, or 0 if the file cannot be read or the cells do not fit. Like `LoadImage`, it is masked with black.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
walk = LoadAnimImage("walk.png", 32, 48, 0, 8)
If walk = 0 Then RuntimeError "walk.png not found"
While Not KeyHit(1)
    Cls
    DrawImage walk, 300, 200, (MilliSecs() / 100) Mod 8
    Flip
Wend
End
```
