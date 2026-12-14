---
id: command.stringheight
kind: command
title: StringHeight
symbol: StringHeight
category: commands/2d/text
summary: Returns the height in pixels that a text has in the current font.
compat: original
see: [command.stringwidth, command.fontheight]
aliases: [text height, measure text]
---

## Syntax

```blitz
h = StringHeight(string$)
```

## Parameters

| Parameter | Description |
|---|---|
| string$ | The text to measure. |

## Returns

The height in pixels of one line of the text in the current font; the same as [FontHeight](help:command.fontheight) for any single-line text.

## Example

```blitz
Graphics 640, 480, 0, 2
label$ = "Start game"
w = StringWidth(label) + 20 : h = StringHeight(label) + 10
Rect 320 - w / 2, 240 - h / 2, w, h, False
Text 320, 240, label, True, True
WaitKey
End
```
