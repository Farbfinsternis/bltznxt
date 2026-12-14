---
id: command.graphicsbuffer
kind: command
title: GraphicsBuffer
symbol: GraphicsBuffer
category: commands/2d/graphics
summary: Returns the buffer that is currently set for drawing.
compat: original
see: [command.setbuffer, command.backbuffer]
aliases: [current buffer, active buffer]
---

## Syntax

```blitz
buffer = GraphicsBuffer()
```

## Returns

The buffer last set with [SetBuffer](help:command.setbuffer) or by `Graphics`. Useful to restore it after drawing into an image.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
img = CreateImage(32, 32)
old = GraphicsBuffer()
SetBuffer ImageBuffer(img)
Oval 0, 0, 32, 32
SetBuffer old
DrawImage img, 100, 100
Flip
WaitKey
End
```
