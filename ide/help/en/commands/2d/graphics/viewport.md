---
id: command.viewport
kind: command
title: Viewport
symbol: Viewport
category: commands/2d/graphics
summary: Limits drawing in the current buffer to a rectangle.
compat: original
see: [command.origin, command.cls]
aliases: [clip, clipping, scissor, split screen]
---

## Syntax

```blitz
Viewport x, y, width, height
```

## Parameters

| Parameter | Description |
|---|---|
| x, y | Top left corner of the rectangle in the buffer. |
| width, height | Size of the rectangle. |

## Returns

Nothing. Drawing outside the rectangle is cut off, and `Cls` clears only the rectangle. `SetBuffer` resets it to the whole buffer.

## Example

```blitz
Graphics 640, 480, 0, 2
Viewport 100, 100, 200, 100
ClsColor 0, 0, 120
Cls
For i = 0 To 50
    Line Rand(640), Rand(480), Rand(640), Rand(480)
Next
WaitKey
End
```
