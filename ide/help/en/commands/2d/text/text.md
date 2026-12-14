---
id: command.text
kind: command
title: Text
symbol: Text
category: commands/2d/text
summary: Draws text at a position in the current buffer.
compat: original
see: [command.setfont, command.stringwidth, command.print]
aliases: [draw text, drawstring, label, score display, hud]
---

## Syntax

```blitz
Text x, y, text$[, centre_x][, centre_y]
```

## Parameters

| Parameter | Description |
|---|---|
| x, y | Position in pixels, moved by `Origin`. Without centring it is the top left corner of the text. |
| text$ | The text. |
| centre_x | Optional. True centres the text horizontally on `x`. Default False. |
| centre_y | Optional. True centres the text vertically on `y`. Default False. |

## Returns

Nothing. The text is drawn in the colour of `Color` with the font of [SetFont](help:command.setfont) into the current buffer, also into an image buffer. Only the letters are drawn; the background stays as it is.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
score = 0
While Not KeyHit(1)
    score = score + 1
    Cls
    Color 255, 255, 0
    Text 320, 200, "SPACE MINER", True, True
    Color 255, 255, 255
    Text 10, 10, "Score: " + score
    Text 320, 460, "Press Escape", True
    Flip
Wend
End
```
