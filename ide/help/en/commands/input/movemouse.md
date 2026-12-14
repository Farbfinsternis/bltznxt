---
id: command.movemouse
kind: command
title: MoveMouse
symbol: MoveMouse
category: commands/input
summary: Puts the mouse pointer at a position in the graphics window.
compat: changed
see: [command.mousexspeed, command.hidepointer, command.mousex]
aliases: [set mouse position, warp mouse, center mouse, mouse look]
---

## Syntax

```blitz
MoveMouse x, y
```

## Parameters

| Parameter | Description |
|---|---|
| x, y | New position in pixels of the graphics mode. |

## Returns

Nothing. [MouseX](help:command.mousex) and [MouseY](help:command.mousey) return the new position at once, and [MouseXSpeed](help:command.mousexspeed) and [MouseYSpeed](help:command.mouseyspeed) measure from there. Movement that happened before the call is not lost: it counts from the new position.

## Differences to Blitz3D

While the window does not have the input focus, the real pointer stays where it is; the program still sees the new position. Blitz3D moved the pointer anyway, so a game that centres the mouse every frame caught the pointer of the whole desktop after switching to another window. With the pointer hidden by [HidePointer](help:command.hidepointer), the first `MoveMouse` keeps the pointer inside the window.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    If KeyHit(57) Then MoveMouse 320, 240
    Cls
    Text 10, 10, "Space puts the mouse into the middle. Escape ends."
    Text MouseX(), MouseY(), "X", True, True
    Flip
Wend
End
```
