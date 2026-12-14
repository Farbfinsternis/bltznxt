---
id: command.loadfont
kind: command
title: LoadFont
symbol: LoadFont
category: commands/2d/text
summary: Loads an installed font or a font file in a given size and returns its handle.
compat: original
see: [command.setfont, command.freefont, command.text]
aliases: [font, ttf, truetype, font size, bold, italic]
---

## Syntax

```blitz
font = LoadFont(fontname$[, height][, bold][, italic][, underline])
```

## Parameters

| Parameter | Description |
|---|---|
| fontname$ | Name of an installed font family such as `"Arial"`, or the path of a font file such as `"fonts\title.ttf"`. A name with a dot counts as a file; if the file does not exist, the name before the dot is used as the family. |
| height | Optional. Height of a text line in pixels. Default 12. |
| bold | Optional. True for bold. Default False. |
| italic | Optional. True for italic. Default False. |
| underline | Optional. True for underlined text. Default False. |

## Returns

A font handle for [SetFont](help:command.setfont), or 0 if `height` is 0 or less. An unknown family is replaced by a font with the measurements of Arial, as Windows does in Blitz3D. Fonts stay valid when the graphics mode changes; free them with [FreeFont](help:command.freefont).

On Linux the fonts come from fontconfig; the package `fonts-liberation` provides fonts with the measurements of Arial, Times New Roman and Courier New.

## Example

```blitz
Graphics 640, 480, 0, 2
title = LoadFont("Arial", 48, True)
small = LoadFont("Arial", 16)
SetFont title
Text 320, 150, "Big title", True, True
SetFont small
Text 320, 220, "Small text below", True, True
FreeFont title
FreeFont small
WaitKey
End
```
