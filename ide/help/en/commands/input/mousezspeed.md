---
id: command.mousezspeed
kind: command
title: MouseZSpeed
symbol: MouseZSpeed
category: commands/input
summary: Returns the number of mouse wheel steps since the last call.
compat: original
see: [command.mousez]
aliases: [mouse wheel, scroll wheel, scrolling]
---

## Syntax

```blitz
steps = MouseZSpeed()
```

## Returns

The wheel steps since the last `MouseZSpeed` call: positive away from the user, negative towards the user, 0 if the wheel did not turn.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
selected = 0
While Not KeyHit(1)
    selected = selected - MouseZSpeed()
    If selected < 0 Then selected = 0
    If selected > 4 Then selected = 4
    Cls
    For i = 0 To 4
        If i = selected Then Text 10, 10 + i * 20, "> Weapon " + (i + 1) Else Text 10, 10 + i * 20, "  Weapon " + (i + 1)
    Next
    Flip
Wend
End
```
