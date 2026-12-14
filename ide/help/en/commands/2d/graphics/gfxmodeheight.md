---
id: command.gfxmodeheight
kind: command
title: GfxModeHeight
symbol: GfxModeHeight
category: commands/2d/graphics
summary: Returns the height of a full screen mode.
compat: original
see: [command.countgfxmodes, command.gfxmodeexists]
aliases: [display mode, resolution]
---

## Syntax

```blitz
value = GfxModeHeight(mode)
```

## Parameters

| Parameter | Description |
|---|---|
| mode | Mode number from 1 to `CountGfxModes()`. |

## Returns

The height of the mode; 0 for a number outside the list.

## Example

```blitz
Print "First mode: " + GfxModeWidth(1) + " x " + GfxModeHeight(1) + " x " + GfxModeDepth(1)
```
