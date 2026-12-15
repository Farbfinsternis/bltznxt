---
id: command.countgfxmodes3d
kind: command
title: CountGfxModes3D
symbol: CountGfxModes3D
category: commands/3d/graphics-mode
summary: Returns the number of full screen modes that support 3D.
compat: original
see: [command.gfxmode3d, command.countgfxmodes, command.gfxmodewidth]
aliases: [display modes, 3d resolutions]
---

## Syntax

```blitz
count = CountGfxModes3D()
```

## Returns

The same number as [CountGfxModes](help:command.countgfxmodes): every mode supports 3D today. Read the modes with `GfxModeWidth`, `GfxModeHeight` and `GfxModeDepth`.

## Example

```blitz
For i = 1 To CountGfxModes3D()
    If GfxMode3D(i) Then Print GfxModeWidth(i) + " x " + GfxModeHeight(i) + " x " + GfxModeDepth(i)
Next
```
