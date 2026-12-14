---
id: command.updategamma
kind: command
title: UpdateGamma
symbol: UpdateGamma
category: commands/2d/graphics
summary: Applies the gamma table set with SetGamma.
compat: original
see: [command.setgamma]
aliases: [gamma, brightness]
---

## Syntax

```blitz
UpdateGamma [calibrate]
```

## Parameters

| Parameter | Description |
|---|---|
| calibrate | Optional. Ignored. |

## Returns

Nothing. Only in full screen on Windows; the gamma of the desktop is restored when the program ends.

## Example

```blitz
Graphics 640, 480, 0, 1
For i = 0 To 255 : SetGamma i, i, i, i, 0, 0 : Next   ; red only
UpdateGamma
WaitKey
End
```
