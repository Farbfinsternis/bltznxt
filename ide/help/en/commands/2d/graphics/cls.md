---
id: command.cls
kind: command
title: Cls
symbol: Cls
category: commands/2d/graphics
summary: Clears the current buffer with the clear colour.
compat: original
see: [command.clscolor, command.setbuffer]
aliases: [clear screen, erase]
---

## Syntax

```blitz
Cls
```

## Returns

Nothing. Fills the current buffer, or its `Viewport`, with the colour of [ClsColor](help:command.clscolor), black at the start.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    Oval MouseX() - 10, MouseY() - 10, 20, 20
    Flip
Wend
End
```
