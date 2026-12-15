---
id: command.hwtexunits
kind: command
title: HWTexUnits
symbol: HWTexUnits
category: commands/3d/graphics-mode
summary: Returns how many texture layers are mixed on one surface.
compat: original
see: [command.entitytexture, command.gfxdrivercaps3d]
aliases: [texture units, multitexturing]
---

## Syntax

```blitz
n = HWTexUnits()
```

## Returns

Always 4: the number of texture layers (index 0 to 3 of `EntityTexture` and `BrushTexture`) that BLTZNXT mixes.

## Example

```blitz
Print HWTexUnits() + " texture layers"
```
