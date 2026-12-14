---
id: command.backbuffer
kind: command
title: BackBuffer
symbol: BackBuffer
category: commands/2d/graphics
summary: Returns the back buffer, the hidden picture that Flip shows.
compat: original
see: [command.frontbuffer, command.setbuffer, command.flip]
aliases: [double buffering, hidden buffer, offscreen]
---

## Syntax

```blitz
buffer = BackBuffer()
```

## Returns

The back buffer. Draw the next picture into it and show it with [Flip](help:command.flip); that avoids flicker. `Graphics3D` starts with it set, `Graphics` with the front buffer.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
x = 0
While Not KeyHit(1)
    x = (x + 2) Mod 640
    Cls
    Rect x, 200, 40, 40
    Flip
Wend
End
```
