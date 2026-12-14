---
id: command.graphicslost
kind: command
title: GraphicsLost
symbol: GraphicsLost
category: commands/2d/graphics
summary: Always returns 0 in BLTZNXT.
compat: original
see: [command.bufferdirty]
aliases: [lost surface, alt tab]
---

## Syntax

```blitz
lost = GraphicsLost()
```

## Returns

Always 0. In Blitz3D it reported that the graphics were lost, for example after Alt+Tab in full screen; with OpenGL this does not happen.

## Example

```blitz
Graphics 640, 480, 0, 2
If GraphicsLost() Then Text 10, 10, "Reload graphics" Else Text 10, 10, "All fine"
WaitKey
End
```
