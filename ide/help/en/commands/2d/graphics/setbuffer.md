---
id: command.setbuffer
kind: command
title: SetBuffer
symbol: SetBuffer
category: commands/2d/graphics
summary: Selects the buffer that drawing commands draw into.
compat: original
see: [command.backbuffer, command.frontbuffer, command.graphicsbuffer]
aliases: [draw into image, render target, imagebuffer]
---

## Syntax

```blitz
SetBuffer buffer
```

## Parameters

| Parameter | Description |
|---|---|
| buffer | A buffer: `BackBuffer()`, `FrontBuffer()`, `ImageBuffer(image)` or `TextureBuffer(texture)`. |

## Returns

Nothing. `Origin` and `Viewport` of the buffer are reset; colour, clear colour and font stay. All 2D drawing commands, `Cls`, the pixel commands and `Text` go into this buffer.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
img = CreateImage(64, 64)
SetBuffer ImageBuffer(img)
Color 255, 200, 0
Oval 0, 0, 64, 64
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    DrawImage img, MouseX(), MouseY()
    Flip
Wend
End
```
