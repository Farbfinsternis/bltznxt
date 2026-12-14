---
id: command.fontwidth
kind: command
title: FontWidth
symbol: FontWidth
category: commands/2d/text
summary: Returns the width of the widest character of the current font.
compat: original
see: [command.fontheight, command.stringwidth]
aliases: [character width, font size]
---

## Syntax

```blitz
w = FontWidth()
```

## Returns

The width in pixels of the widest character of the font selected with [SetFont](help:command.setfont). For the width of a particular text use [StringWidth](help:command.stringwidth). On Linux it is the width of the letter M.

## Example

```blitz
Graphics 640, 480, 0, 2
Text 10, 10, "Default font: " + FontWidth() + " x " + FontHeight() + " pixels per character"
WaitKey
End
```
