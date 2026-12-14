---
id: command.readpixelfast
kind: command
title: ReadPixelFast
symbol: ReadPixelFast
category: commands/2d/graphics
summary: Returns the colour of a pixel in a locked buffer.
compat: original
see: [command.lockbuffer, command.readpixel, command.writepixelfast]
aliases: [fast pixel, get pixel]
---

## Syntax

```blitz
argb = ReadPixelFast(x, y[, buffer])
```

## Parameters

| Parameter | Description |
|---|---|
| x, y | Position of the pixel. |
| buffer | Optional. The buffer: `BackBuffer()`, `FrontBuffer()`, `ImageBuffer(...)` or `TextureBuffer(...)`. Default: the buffer set with `SetBuffer`. |

## Returns

The colour as `$AARRGGBB`; 0 if the buffer is not locked with [LockBuffer](help:command.lockbuffer) or the position is outside.

## Example

```blitz
Graphics 640, 480, 0, 2
Rect 0, 0, 320, 480
LockBuffer FrontBuffer()
lit = 0
For x = 0 To 639 Step 8
    If ReadPixelFast(x, 240, FrontBuffer()) And $FFFFFF Then lit = lit + 1
Next
UnlockBuffer FrontBuffer()
Text 10, 10, lit + " of 80 points are lit"
WaitKey
End
```
