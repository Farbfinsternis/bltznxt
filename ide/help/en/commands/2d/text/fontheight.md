---
id: command.fontheight
kind: command
title: FontHeight
symbol: FontHeight
category: commands/2d/text
summary: Returns the height of a text line in the current font.
compat: original
see: [command.fontwidth, command.stringheight]
aliases: [line height, font size]
---

## Syntax

```blitz
h = FontHeight()
```

## Returns

The height in pixels of a line in the font selected with [SetFont](help:command.setfont): 13 for the default font, the height given to [LoadFont](help:command.loadfont) for a loaded one. Use it to put lines of [Text](help:command.text) below each other.

## Example

```blitz
Graphics 640, 480, 0, 2
For i = 0 To 9
    Text 10, 10 + i * FontHeight(), "Line " + (i + 1)
Next
WaitKey
End
```
