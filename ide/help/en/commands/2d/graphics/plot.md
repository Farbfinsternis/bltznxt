---
id: command.plot
kind: command
title: Plot
symbol: Plot
category: commands/2d/graphics
summary: Sets one pixel in the drawing colour.
compat: original
see: [command.color, command.writepixel]
aliases: [point, pixel, dot]
---

## Syntax

```blitz
Plot x, y
```

## Parameters

| Parameter | Description |
|---|---|
| x, y | Position of the pixel. |

## Returns

Nothing.

## Example

```blitz
Graphics 640, 480, 0, 2
For i = 1 To 5000
    Color Rand(255), Rand(255), Rand(255)
    Plot Rand(639), Rand(479)
Next
WaitKey
End
```
