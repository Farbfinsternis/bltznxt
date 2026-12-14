---
id: command.hidepointer
kind: command
title: HidePointer
symbol: HidePointer
category: commands/basics/system
summary: Hides the mouse pointer while it is over the program window.
compat: changed
see: [command.showpointer]
aliases: [hide cursor, mouse pointer, mouse look]
---

## Syntax

```blitz
HidePointer
```

## Returns

Nothing. The pointer is hidden over the window; [ShowPointer](help:command.showpointer) brings it back.

## Differences to Blitz3D

A hidden pointer that the program puts back with `MoveMouse` stays inside the window, the usual pattern for mouse look. In Blitz3D a fast movement in windowed mode could carry it out of the window, and a click then hit the window behind. `ShowPointer` or switching to another window (Alt+Tab) releases it. A program that never calls `MoveMouse` is not affected.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
HidePointer
While Not KeyHit(1)
    Cls
    Text MouseX(), MouseY(), "+", True, True
    Text 10, 10, "Your own pointer. Escape ends."
    Flip
Wend
ShowPointer
End
```
