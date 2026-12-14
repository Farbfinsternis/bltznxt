---
id: command.mousedown
kind: command
title: MouseDown
symbol: MouseDown
category: commands/input
summary: Returns 1 while a mouse button is held down, otherwise 0.
compat: original
see: [command.mousehit, command.getmouse]
aliases: [mouse button, click, drag, left button, right button]
---

## Syntax

```blitz
held = MouseDown(button)
```

## Parameters

| Parameter | Description |
|---|---|
| button | 1 = left, 2 = right, 3 = middle button. |

## Returns

1 while the button is held, 0 otherwise or for another number. For one action per click use [MouseHit](help:command.mousehit).

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer FrontBuffer()
Cls
While Not KeyHit(1)
    If MouseDown(1) Then Rect MouseX() - 2, MouseY() - 2, 4, 4
    If MouseDown(2) Then Cls
    Delay 5
Wend
End
```
