---
id: command.mousex
kind: command
title: MouseX
symbol: MouseX
category: commands/input
summary: Returns the horizontal position of the mouse in the graphics window.
compat: original
see: [command.mousey, command.mousexspeed, command.movemouse]
aliases: [mouse position, cursor position, pointer]
---

## Syntax

```blitz
x = MouseX()
```

## Returns

The x coordinate in pixels of the graphics mode, 0 at the left edge. In a scaled window or in full screen it is converted to the resolution set with `Graphics`, so it always fits the drawing coordinates.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    Text 10, 10, "Mouse at " + MouseX() + ", " + MouseY()
    Line MouseX(), 0, MouseX(), 479
    Line 0, MouseY(), 639, MouseY()
    Flip
Wend
End
```
