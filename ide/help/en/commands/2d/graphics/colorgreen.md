---
id: command.colorgreen
kind: command
title: ColorGreen
symbol: ColorGreen
category: commands/2d/graphics
summary: Returns the green part of the drawing color.
compat: original
see: [command.color, command.getcolor]
aliases: [current color, color component]
---

## Syntax

```blitz
green = ColorGreen()
```

## Returns

The green component from 0 to 255 of the color set with [Color](help:command.color) or read with [GetColor](help:command.getcolor).

## Example

```blitz
Graphics 640, 480, 0, 2
Color 255, 128, 0
Text 10, 10, "Color: " + ColorRed() + ", " + ColorGreen() + ", " + ColorBlue()
WaitKey
End
```
