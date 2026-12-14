---
id: command.graphicswidth
kind: command
title: GraphicsWidth
symbol: GraphicsWidth
category: commands/2d/graphics
summary: Returns the width of the current graphics mode.
compat: original
see: [command.graphicsheight, command.graphicsdepth, command.graphics]
aliases: [screen width, resolution]
---

## Syntax

```blitz
w = GraphicsWidth()
```

## Returns

The width given to `Graphics` or `Graphics3D`, also in a stretched window or in full screen; 0 before the first `Graphics`.

## Example

```blitz
Graphics 640, 480, 0, 2
Text GraphicsWidth() / 2, GraphicsHeight() / 2, "Centre", True, True
WaitKey
End
```
