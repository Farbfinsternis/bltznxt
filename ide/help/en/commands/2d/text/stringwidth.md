---
id: command.stringwidth
kind: command
title: StringWidth
symbol: StringWidth
category: commands/2d/text
summary: Returns the width in pixels that a text has in the current font.
compat: original
see: [command.stringheight, command.text, command.fontwidth]
aliases: [text width, measure text, right align]
---

## Syntax

```blitz
w = StringWidth(string$)
```

## Parameters

| Parameter | Description |
|---|---|
| string$ | The text to measure. |

## Returns

The width in pixels that [Text](help:command.text) would need for the text with the current font. Useful to align text to the right or to fit a box around it. With a TrueType font the value can differ from Blitz3D by a few pixels, because the letters are laid out by another library.

## Example

```blitz
Graphics 640, 480, 0, 2
score$ = "Score: 12345"
Text 630 - StringWidth(score), 10, score     ; right-aligned
WaitKey
End
```
