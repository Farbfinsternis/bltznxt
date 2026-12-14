---
id: command.mousey
kind: command
title: MouseY
symbol: MouseY
category: commands/input
summary: Returns the vertical position of the mouse in the graphics window.
compat: original
see: [command.mousex, command.mouseyspeed, command.movemouse]
aliases: [mouse position, cursor position, pointer]
---

## Syntax

```blitz
y = MouseY()
```

## Returns

The y coordinate in pixels of the graphics mode, 0 at the top edge. Everything said for [MouseX](help:command.mousex) applies.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    If MouseY() < 240 Then Text 10, 10, "Upper half" Else Text 10, 10, "Lower half"
    Flip
Wend
End
```
