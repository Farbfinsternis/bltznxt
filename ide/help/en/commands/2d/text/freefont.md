---
id: command.freefont
kind: command
title: FreeFont
symbol: FreeFont
category: commands/2d/text
summary: Frees a font loaded with LoadFont.
compat: original
see: [command.loadfont, command.setfont]
aliases: [unload font, delete font]
---

## Syntax

```blitz
FreeFont font
```

## Parameters

| Parameter | Description |
|---|---|
| font | A handle from [LoadFont](help:command.loadfont). |

## Returns

Nothing. If the font was selected with [SetFont](help:command.setfont), the default font is used again.

## Example

```blitz
Graphics 640, 480, 0, 2
f = LoadFont("Arial", 30)
SetFont f
Text 10, 10, "With Arial"
FreeFont f
Text 10, 60, "Back to the default font"
WaitKey
End
```
