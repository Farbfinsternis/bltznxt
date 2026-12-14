---
id: command.mousehit
kind: command
title: MouseHit
symbol: MouseHit
category: commands/input
summary: Returns how often a mouse button was clicked since the last MouseHit for that button.
compat: original
see: [command.mousedown, command.getmouse, command.flushmouse]
aliases: [mouse click, click, button pressed]
---

## Syntax

```blitz
count = MouseHit(button)
```

## Parameters

| Parameter | Description |
|---|---|
| button | 1 = left, 2 = right, 3 = middle button. |

## Returns

The number of clicks since the last `MouseHit` call for the same button, usually 0 or 1. The count starts again at 0 with every call.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
score = 0
x = Rand(20, 620) : y = Rand(20, 460)
While Not KeyHit(1)
    If MouseHit(1)
        If Abs(MouseX() - x) < 20 And Abs(MouseY() - y) < 20
            score = score + 1
            x = Rand(20, 620) : y = Rand(20, 460)
        EndIf
    EndIf
    Cls
    Oval x - 20, y - 20, 40, 40
    Text 10, 10, "Click the circle. Score: " + score
    Flip
Wend
End
```
