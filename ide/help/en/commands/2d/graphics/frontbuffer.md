---
id: command.frontbuffer
kind: command
title: FrontBuffer
symbol: FrontBuffer
category: commands/2d/graphics
summary: Returns the front buffer, the picture that is on the screen.
compat: original
see: [command.backbuffer, command.setbuffer]
aliases: [visible buffer, screen]
---

## Syntax

```blitz
buffer = FrontBuffer()
```

## Returns

The front buffer. What is drawn into it appears without `Flip`, as soon as the program waits or checks the input (at most every 100 ms). In a window it is the same picture as the back buffer, as in Blitz3D. `Print` always writes into it.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer FrontBuffer()
For i = 0 To 20
    Oval Rand(600), Rand(440), 40, 40
    Delay 100
Next
WaitKey
End
```
