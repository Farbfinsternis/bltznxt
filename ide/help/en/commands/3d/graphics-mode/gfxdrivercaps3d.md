---
id: command.gfxdrivercaps3d
kind: command
title: GfxDriverCaps3D
symbol: GfxDriverCaps3D
category: commands/3d/graphics-mode
summary: Returns the 3D capability level of the graphics driver.
compat: original
see: [command.gfxdriver3d, command.hwtexunits]
aliases: [cube map support, driver caps]
---

## Syntax

```blitz
level = GfxDriverCaps3D()
```

## Returns

Always 110: the level of Blitz3D for drivers that support cube map textures (100 means without).

## Example

```blitz
If GfxDriverCaps3D() >= 110 Then Print "Cube maps are supported"
```
