---
id: command.rect
kind: command
title: Rect
symbol: Rect
category: commands/2d/graphics
summary: Draws a filled or outlined rectangle.
compat: original
see: [command.oval, command.color]
aliases: [rectangle, box, square]
---

## Syntax

```blitz
Rect x, y, width, height[, solid]
```

## Parameters

| Parameter | Description |
|---|---|
| x, y | Top left corner. |
| width, height | Size; nothing is drawn if one of them is 0 or less. |
| solid | Optional. True fills the rectangle, False draws only the outline. Default True. |

## Returns

Nothing.

## Example

```blitz
Graphics 640, 480, 0, 2
Rect 100, 100, 200, 100
Rect 350, 100, 200, 100, False
WaitKey
End
```
