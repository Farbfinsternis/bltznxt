---
id: command.line
kind: command
title: Line
symbol: Line
category: commands/2d/graphics
summary: Draws a line between two points.
compat: original
see: [command.color, command.rect]
aliases: [draw line]
---

## Syntax

```blitz
Line x1, y1, x2, y2
```

## Parameters

| Parameter | Description |
|---|---|
| x1, y1 | Start point. |
| x2, y2 | End point; both ends are drawn. |

## Returns

Nothing. The line is drawn in the drawing colour.

## Example

```blitz
Graphics 640, 480, 0, 2
For a = 0 To 359 Step 10
    Line 320, 240, 320 + Cos(a) * 200, 240 + Sin(a) * 200
Next
WaitKey
End
```
