---
id: command.colorred
kind: command
title: ColorRed
symbol: ColorRed
category: commands/2d/graphics
summary: Returns the red part of the drawing colour.
compat: original
see: [command.color, command.getcolor]
aliases: [current colour, colour component]
---

## Syntax

```blitz
red = ColorRed()
```

## Returns

The red component from 0 to 255 of the colour set with [Color](help:command.color) or read with [GetColor](help:command.getcolor).

## Example

```blitz
Graphics 640, 480, 0, 2
Color 255, 128, 0
Text 10, 10, "Colour: " + ColorRed() + ", " + ColorGreen() + ", " + ColorBlue()
WaitKey
End
```
