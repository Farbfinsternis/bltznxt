---
id: command.getcolor
kind: command
title: GetColor
symbol: GetColor
category: commands/2d/graphics
summary: Makes the colour of a pixel the drawing colour.
compat: original
see: [command.colorred, command.readpixel]
aliases: [pick colour, eyedropper, read colour]
---

## Syntax

```blitz
GetColor x, y
```

## Parameters

| Parameter | Description |
|---|---|
| x, y | Position in the current buffer. |

## Returns

Nothing. The colour of the pixel becomes the drawing colour; read it with [ColorRed](help:command.colorred), `ColorGreen` and `ColorBlue`.

## Example

```blitz
Graphics 640, 480, 0, 2
Color 40, 160, 220
Rect 100, 100, 50, 50
Color 255, 255, 255
GetColor 120, 120
Text 10, 10, "Picked: " + ColorRed() + ", " + ColorGreen() + ", " + ColorBlue()
WaitKey
End
```
