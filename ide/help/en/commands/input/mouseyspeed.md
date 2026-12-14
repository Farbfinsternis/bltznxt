---
id: command.mouseyspeed
kind: command
title: MouseYSpeed
symbol: MouseYSpeed
category: commands/input
summary: Returns how far the mouse moved vertically since the last call.
compat: original
see: [command.mousexspeed, command.movemouse]
aliases: [mouse look, mouse delta, mouse movement, relative mouse]
---

## Syntax

```blitz
dy = MouseYSpeed()
```

## Returns

The distance in pixels between the current y position and the position at the last `MouseYSpeed` call or the last [MoveMouse](help:command.movemouse); positive downwards. See [MouseXSpeed](help:command.mousexspeed) for mouse look.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
HidePointer
pitch = 240
MoveMouse 320, 240
MouseYSpeed()
While Not KeyHit(1)
    pitch = pitch + MouseYSpeed()
    MoveMouse 320, 240
    Cls
    Line 0, pitch, 639, pitch
    Text 10, 10, "Move the mouse up and down. Escape ends."
    Flip
Wend
End
```
