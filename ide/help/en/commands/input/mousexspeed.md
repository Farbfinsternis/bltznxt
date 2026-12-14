---
id: command.mousexspeed
kind: command
title: MouseXSpeed
symbol: MouseXSpeed
category: commands/input
summary: Returns how far the mouse moved horizontally since the last call.
compat: original
see: [command.mouseyspeed, command.movemouse, command.hidepointer]
aliases: [mouse look, mouse delta, mouse movement, relative mouse]
---

## Syntax

```blitz
dx = MouseXSpeed()
```

## Returns

The distance in pixels between the current x position and the position at the last `MouseXSpeed` call or the last [MoveMouse](help:command.movemouse); positive to the right. Call it once before the loop, so that the first frame does not count the way from wherever the mouse was.

For mouse look, read the speed every frame, then put the mouse back into the middle with `MoveMouse`, so that it never reaches the edge of the window. Hide the pointer with [HidePointer](help:command.hidepointer).

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
HidePointer
angle# = 0
MoveMouse 320, 240
MouseXSpeed() : MouseYSpeed()      ; start from the middle
While Not KeyHit(1)
    angle = angle + MouseXSpeed() * 0.5
    MoveMouse 320, 240
    Cls
    Line 320, 240, 320 + Cos(angle) * 100, 240 + Sin(angle) * 100
    Text 10, 10, "Move the mouse sideways. Escape ends."
    Flip
Wend
End
```
