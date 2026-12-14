---
id: command.color
kind: command
title: Color
symbol: Color
category: commands/2d/graphics
summary: Sets the drawing colour for lines, shapes, plots and text.
compat: original
see: [command.clscolor, command.colorred, command.rgb]
aliases: [draw colour, pen colour, set colour]
---

## Syntax

```blitz
Color red, green, blue
```

## Parameters

| Parameter | Description |
|---|---|
| red, green, blue | Colour components from 0 to 255; values outside are limited. |

## Returns

Nothing. White at the start and after every `Graphics`. Applies to `Plot`, `Line`, `Rect`, `Oval`, `Poly`, `Text` and `Print` in every buffer.

## Example

```blitz
Graphics 640, 480, 0, 2
For i = 0 To 255
    Color i, 0, 255 - i
    Line i * 2, 0, i * 2, 479
Next
WaitKey
End
```
