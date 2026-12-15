---
id: command.gfxmode3d
kind: command
title: GfxMode3D
symbol: GfxMode3D
category: commands/3d/graphics-mode
summary: Returns 1 if a full screen mode supports 3D.
compat: original
see: [command.countgfxmodes3d, command.gfxmode3dexists]
aliases: [3d capable mode]
---

## Syntax

```blitz
ok = GfxMode3D(mode)
```

## Parameters

| Parameter | Description |
|---|---|
| mode | Mode number from 1 to `CountGfxModes3D()`. |

## Returns

1 for every valid mode number, 0 outside the list.

## Example

```blitz
Print GfxMode3D(1)
```
