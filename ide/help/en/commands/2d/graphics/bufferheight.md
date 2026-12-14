---
id: command.bufferheight
kind: command
title: BufferHeight
symbol: BufferHeight
category: commands/2d/graphics
summary: Returns the height of a buffer in pixels.
compat: new
see: [command.bufferwidth, command.graphicsheight]
aliases: [buffer size]
---

## Syntax

```blitz
h = BufferHeight(buffer)
```

## Parameters

| Parameter | Description |
|---|---|
| buffer | Any buffer. |

## Returns

The height of the screen, image or texture behind the buffer; 0 for an invalid buffer.

## Differences to Blitz3D

Blitz3D does not have `BufferHeight`.

## Example

```blitz
Graphics 640, 480, 0, 2
Text 10, 10, "Back buffer height: " + BufferHeight(BackBuffer())
WaitKey
End
```
