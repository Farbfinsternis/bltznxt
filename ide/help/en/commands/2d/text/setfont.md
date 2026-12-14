---
id: command.setfont
kind: command
title: SetFont
symbol: SetFont
category: commands/2d/text
summary: Selects the font for Text, Print and the font measurements.
compat: original
see: [command.loadfont, command.freefont, command.fontheight]
aliases: [change font, select font]
---

## Syntax

```blitz
SetFont font
```

## Parameters

| Parameter | Description |
|---|---|
| font | A handle from [LoadFont](help:command.loadfont). |

## Returns

Nothing. The font applies to [Text](help:command.text), `Print`, `Write` and `Input` and to [FontWidth](help:command.fontwidth), [FontHeight](help:command.fontheight), [StringWidth](help:command.stringwidth) and [StringHeight](help:command.stringheight), in all buffers. `Graphics` and `Graphics3D` switch back to the default font, a Courier 13 pixels high.

## Example

```blitz
Graphics 640, 480, 0, 2
big = LoadFont("Arial", 32)
Text 10, 10, "Default font"
SetFont big
Text 10, 40, "Arial, 32 pixels"
WaitKey
End
```
