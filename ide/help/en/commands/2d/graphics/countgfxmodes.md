---
id: command.countgfxmodes
kind: command
title: CountGfxModes
symbol: CountGfxModes
category: commands/2d/graphics
summary: Returns the number of full screen modes.
compat: original
see: [command.gfxmodewidth, command.gfxmodeexists]
aliases: [display modes, resolutions, list modes]
---

## Syntax

```blitz
count = CountGfxModes()
```

## Returns

The number of modes, numbered from 1. Each resolution appears twice, first all with 32 bit, then all with 16 bit, because programs from the time of Blitz3D check for 16-bit modes before they start; the desktop resolution comes first.

## Example

```blitz
For i = 1 To CountGfxModes()
    Print i + ": " + GfxModeWidth(i) + " x " + GfxModeHeight(i) + " x " + GfxModeDepth(i)
Next
```
