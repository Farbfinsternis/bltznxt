---
id: command.bufferwidth
kind: command
title: BufferWidth
symbol: BufferWidth
category: commands/2d/graphics
summary: Returns the width of a buffer in pixels.
compat: new
see: [command.bufferheight, command.graphicswidth]
aliases: [buffer size]
---

## Syntax

```blitz
w = BufferWidth(buffer)
```

## Parameters

| Parameter | Description |
|---|---|
| buffer | Any buffer. |

## Returns

The width of the screen, image or texture behind the buffer; 0 for an invalid buffer.

## Differences to Blitz3D

Blitz3D does not have `BufferWidth`; use `ImageWidth`, `TextureWidth` or `GraphicsWidth` there.

## Example

```blitz
Graphics 640, 480, 0, 2
img = CreateImage(100, 50)
Text 10, 10, "Image buffer: " + BufferWidth(ImageBuffer(img)) + " x " + BufferHeight(ImageBuffer(img))
WaitKey
End
```
