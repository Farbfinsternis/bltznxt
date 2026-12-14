---
id: command.setgamma
kind: command
title: SetGamma
symbol: SetGamma
category: commands/2d/graphics
summary: Changes one entry of the gamma table for full screen.
compat: original
see: [command.updategamma, command.gammared]
aliases: [brightness, gamma, fade]
---

## Syntax

```blitz
SetGamma src_red, src_green, src_blue, dest_red#, dest_green#, dest_blue#
```

## Parameters

| Parameter | Description |
|---|---|
| src_red, src_green, src_blue | The input values from 0 to 255 to change, one per colour channel. |
| dest_red#, dest_green#, dest_blue# | The output values for them, from 0 to 255. |

## Returns

Nothing. The change becomes visible with [UpdateGamma](help:command.updategamma), and only in full screen on Windows; in a window and on Linux the table is kept but not shown.

## Example

```blitz
Graphics 640, 480, 0, 1
For i = 0 To 255
    SetGamma i, i, i, i * 0.5, i * 0.5, i * 0.5    ; half as bright
Next
UpdateGamma
Text 10, 10, "Darker. Press a key."
WaitKey
End
```
