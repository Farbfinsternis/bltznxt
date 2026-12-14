---
id: command.writepixelfast
kind: command
title: WritePixelFast
symbol: WritePixelFast
category: commands/2d/graphics
summary: Sets the colour of a pixel in a locked buffer.
compat: original
see: [command.lockbuffer, command.writepixel, command.readpixelfast]
aliases: [fast pixel, put pixel, plasma]
---

## Syntax

```blitz
WritePixelFast x, y, argb[, buffer]
```

## Parameters

| Parameter | Description |
|---|---|
| x, y | Position of the pixel. |
| argb | The colour as `$AARRGGBB`. |
| buffer | Optional. The buffer: `BackBuffer()`, `FrontBuffer()`, `ImageBuffer(...)` or `TextureBuffer(...)`. Default: the buffer set with `SetBuffer`. |

## Returns

Nothing. Only works while the buffer is locked with [LockBuffer](help:command.lockbuffer); a position outside the buffer is ignored.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
LockBuffer
For y = 0 To 479
    For x = 0 To 639
        WritePixelFast x, y, Rgb(x * 255 / 639, y * 255 / 479, 128)
    Next
Next
UnlockBuffer
Flip
WaitKey
End
```
