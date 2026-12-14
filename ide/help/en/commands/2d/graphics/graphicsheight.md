---
id: command.graphicsheight
kind: command
title: GraphicsHeight
symbol: GraphicsHeight
category: commands/2d/graphics
summary: Returns the height of the current graphics mode.
compat: original
see: [command.graphicswidth, command.graphics]
aliases: [screen height, resolution]
---

## Syntax

```blitz
h = GraphicsHeight()
```

## Returns

The height given to `Graphics` or `Graphics3D`; 0 before the first `Graphics`.

## Example

```blitz
Graphics 640, 480, 0, 2
Line 0, GraphicsHeight() - 1, GraphicsWidth() - 1, GraphicsHeight() - 1
WaitKey
End
```
