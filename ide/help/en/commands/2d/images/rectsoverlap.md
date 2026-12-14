---
id: command.rectsoverlap
kind: command
title: RectsOverlap
symbol: RectsOverlap
category: commands/2d/images
summary: Returns 1 if two rectangles overlap.
compat: original
see: [command.imagerectoverlap]
aliases: [rectangle collision, bounding box]
---

## Syntax

```blitz
hit = RectsOverlap(x1, y1, width1, height1, x2, y2, width2, height2)
```

## Parameters

| Parameter | Description |
|---|---|
| x1, y1, width1, height1 | The first rectangle. |
| x2, y2, width2, height2 | The second rectangle. |

## Returns

1 if they overlap, otherwise 0. Rectangles that only touch at an edge do not overlap.

## Example

```blitz
Print RectsOverlap(0, 0, 10, 10, 5, 5, 10, 10)
Print RectsOverlap(0, 0, 10, 10, 10, 0, 10, 10)
```
