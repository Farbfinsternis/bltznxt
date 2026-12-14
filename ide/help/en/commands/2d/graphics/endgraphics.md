---
id: command.endgraphics
kind: command
title: EndGraphics
symbol: EndGraphics
category: commands/2d/graphics
summary: Closes the graphics window and returns to text mode.
compat: original
see: [command.graphics]
aliases: [close window, text mode]
---

## Syntax

```blitz
EndGraphics
```

## Returns

Nothing. Like [Graphics](help:command.graphics) it frees all images and the 3D scene and resets colours and font. `Print` and `Input` use the console again.

## Example

```blitz
Graphics 640, 480, 0, 2
Text 10, 10, "Graphics for two seconds"
Delay 2000
EndGraphics
Print "Back in the console"
```
