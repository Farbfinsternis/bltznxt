---
id: command.writepixel
kind: command
title: WritePixel
symbol: WritePixel
category: commands/2d/graphics
summary: Sets the colour of a pixel.
compat: original
see: [command.readpixel, command.writepixelfast, command.rgb]
aliases: [set pixel, put pixel]
---

## Syntax

```blitz
WritePixel x, y, argb[, buffer]
```

## Parameters

| Parameter | Description |
|---|---|
| x, y | Position of the pixel. |
| argb | The colour as `$AARRGGBB`, for example `$FF00FF00` for green; see [Rgb](help:command.rgb). |
| buffer | Optional. The buffer: `BackBuffer()`, `FrontBuffer()`, `ImageBuffer(...)` or `TextureBuffer(...)`. Default: the buffer set with `SetBuffer`. |

## Returns

Nothing. Works without `LockBuffer`; a position outside the buffer is ignored.

## Example

```blitz
Graphics 640, 480, 0, 2
For x = 0 To 255
    WritePixel x + 100, 200, x * $10000
Next
WaitKey
End
```
