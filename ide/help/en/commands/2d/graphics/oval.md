---
id: command.oval
kind: command
title: Oval
symbol: Oval
category: commands/2d/graphics
summary: Draws a filled or outlined ellipse or circle.
compat: original
see: [command.rect, command.color]
aliases: [circle, ellipse]
---

## Syntax

```blitz
Oval x, y, width, height[, solid]
```

## Parameters

| Parameter | Description |
|---|---|
| x, y | Top left corner of the surrounding rectangle. |
| width, height | Size of the surrounding rectangle; equal values make a circle. |
| solid | Optional. True fills, False draws only the outline. Default True. |

## Returns

Nothing.

## Example

```blitz
Graphics 640, 480, 0, 2
Oval 270, 190, 100, 100
Oval 100, 150, 200, 100, False
WaitKey
End
```
