---
id: command.graphicsdepth
kind: command
title: GraphicsDepth
symbol: GraphicsDepth
category: commands/2d/graphics
summary: Returns the colour depth of the current graphics mode.
compat: original
since: 0.11.0
see: [command.graphicswidth, command.graphics]
aliases: [colour depth, bits per pixel]
---

## Syntax

```blitz
d = GraphicsDepth()
```

## Returns

In a window 32, the depth of the desktop, as in Blitz3D. In full screen the depth given to `Graphics`, or 32 for 0.

## Example

```blitz
Graphics 640, 480, 0, 2
Text 10, 10, GraphicsWidth() + " x " + GraphicsHeight() + " x " + GraphicsDepth()
WaitKey
End
```
