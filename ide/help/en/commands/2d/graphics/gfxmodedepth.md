---
id: command.gfxmodedepth
kind: command
title: GfxModeDepth
symbol: GfxModeDepth
category: commands/2d/graphics
summary: Returns the colour depth of a full screen mode.
compat: original
see: [command.countgfxmodes, command.gfxmodeexists]
aliases: [display mode, resolution]
---

## Syntax

```blitz
value = GfxModeDepth(mode)
```

## Parameters

| Parameter | Description |
|---|---|
| mode | Mode number from 1 to `CountGfxModes()`. |

## Returns

The colour depth of the mode; 0 for a number outside the list.

## Example

```blitz
Print "First mode: " + GfxModeWidth(1) + " x " + GfxModeHeight(1) + " x " + GfxModeDepth(1)
```
