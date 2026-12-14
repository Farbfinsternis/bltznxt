---
id: command.mousez
kind: command
title: MouseZ
symbol: MouseZ
category: commands/input
summary: Returns the position of the mouse wheel, counted in steps since the program started.
compat: original
see: [command.mousezspeed]
aliases: [mouse wheel, scroll wheel, zoom]
---

## Syntax

```blitz
z = MouseZ()
```

## Returns

The sum of all wheel steps since the start: each step away from the user adds 1, each step towards the user subtracts 1. For the steps since the last call use [MouseZSpeed](help:command.mousezspeed).

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    size = 50 + MouseZ() * 5
    If size < 5 Then size = 5
    Cls
    Oval 320 - size, 240 - size, size * 2, size * 2
    Text 10, 10, "Turn the mouse wheel. Escape ends."
    Flip
Wend
End
```
