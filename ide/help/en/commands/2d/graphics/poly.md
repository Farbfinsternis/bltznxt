---
id: command.poly
kind: command
title: Poly
symbol: Poly
category: commands/2d/graphics
summary: Draws a filled triangle on the screen.
compat: new
see: [command.line, command.color]
aliases: [triangle, polygon]
---

## Syntax

```blitz
Poly x0, y0, x1, y1, x2, y2
```

## Parameters

| Parameter | Description |
|---|---|
| x0, y0, x1, y1, x2, y2 | The three corners. |

## Returns

Nothing. The triangle is filled in the drawing colour. It is drawn into the back or front buffer, not into an image buffer.

## Differences to Blitz3D

Blitz3D does not have `Poly`.

## Example

```blitz
Graphics 640, 480, 0, 2
Color 255, 200, 0
Poly 320, 100, 200, 350, 440, 350
WaitKey
End
```
