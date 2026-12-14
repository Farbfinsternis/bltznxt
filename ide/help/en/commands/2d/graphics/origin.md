---
id: command.origin
kind: command
title: Origin
symbol: Origin
category: commands/2d/graphics
summary: Moves the point 0, 0 for all drawing in the current buffer.
compat: original
see: [command.viewport, command.setbuffer]
aliases: [offset, translate, scroll]
---

## Syntax

```blitz
Origin x, y
```

## Parameters

| Parameter | Description |
|---|---|
| x, y | Where 0, 0 of the drawing commands lies in the buffer. |

## Returns

Nothing. Applies to drawing commands, `Text` and images until the next `Origin` or `SetBuffer`. `Print` ignores it.

## Example

```blitz
Graphics 640, 480, 0, 2
Origin 320, 240
Line -100, 0, 100, 0
Line 0, -100, 0, 100
Text 5, 5, "0,0 is in the middle"
WaitKey
End
```
