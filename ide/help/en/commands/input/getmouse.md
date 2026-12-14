---
id: command.getmouse
kind: command
title: GetMouse
symbol: GetMouse
category: commands/input
summary: Returns the next mouse button that was clicked, or 0 if there is none. Does not wait.
compat: original
see: [command.waitmouse, command.mousehit]
aliases: [mouse click, mouse queue]
---

## Syntax

```blitz
button = GetMouse()
```

## Returns

The button of the next click in the queue: 1 = left, 2 = right, 3 = middle; 0 if no click is waiting. Every click is kept in order, so two quick clicks give two results.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
clicked$ = "none"
While Not KeyHit(1)
    b = GetMouse()
    If b = 1 Then clicked = "left"
    If b = 2 Then clicked = "right"
    If b = 3 Then clicked = "middle"
    Cls
    Text 10, 10, "Last click: " + clicked
    Flip
Wend
End
```
