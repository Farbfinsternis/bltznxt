---
id: command.readpixel
kind: command
title: ReadPixel
symbol: ReadPixel
category: commands/2d/graphics
summary: Returns the colour of a pixel.
compat: original
since: 0.11.0
see: [command.writepixel, command.readpixelfast, command.getcolor]
aliases: [get pixel, pixel colour, collision colour]
---

## Syntax

```blitz
argb = ReadPixel(x, y[, buffer])
```

## Parameters

| Parameter | Description |
|---|---|
| x, y | Position of the pixel. |
| buffer | Optional. The buffer: `BackBuffer()`, `FrontBuffer()`, `ImageBuffer(...)` or `TextureBuffer(...)`. Default: the buffer set with `SetBuffer`. |

## Returns

The colour as `$AARRGGBB`; on the screen the alpha part is always `$FF`. Outside the screen the result is `$FF000000`. Works without `LockBuffer`; for many pixels lock the buffer and use [ReadPixelFast](help:command.readpixelfast).

## Example

```blitz
Graphics 640, 480, 0, 2
Color 255, 0, 0
Rect 100, 100, 50, 50
argb = ReadPixel(120, 120)
Text 10, 10, "Pixel: $" + Hex(argb) + ", red part " + ((argb Shr 16) And 255)
WaitKey
End
```
