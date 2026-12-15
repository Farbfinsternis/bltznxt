---
id: command.gfxdriver3d
kind: command
title: GfxDriver3D
symbol: GfxDriver3D
category: commands/3d/graphics-mode
summary: Returns 1 if a graphics driver supports 3D.
compat: original
see: [command.countgfxdrivers, command.gfxdrivercaps3d]
aliases: [3d capable driver]
---

## Syntax

```blitz
ok = GfxDriver3D(driver)
```

## Parameters

| Parameter | Description |
|---|---|
| driver | Driver number from 1 to `CountGfxDrivers()`. |

## Returns

1 for every valid driver number, 0 outside the range.

## Example

```blitz
For i = 1 To CountGfxDrivers()
    Print GfxDriverName(i) + ": " + GfxDriver3D(i)
Next
```
