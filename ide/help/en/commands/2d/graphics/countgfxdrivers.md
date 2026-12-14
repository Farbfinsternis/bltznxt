---
id: command.countgfxdrivers
kind: command
title: CountGfxDrivers
symbol: CountGfxDrivers
category: commands/2d/graphics
summary: Returns the number of graphics drivers, one for each display plus the primary driver.
compat: original
since: 0.11.0
see: [command.gfxdrivername, command.setgfxdriver]
aliases: [graphics card, display, monitor]
---

## Syntax

```blitz
count = CountGfxDrivers()
```

## Returns

At least 1. Driver 1 is the primary display driver; after it comes one driver for each display connected to the desktop, as in Blitz3D.

## Example

```blitz
For i = 1 To CountGfxDrivers()
    Print i + ": " + GfxDriverName(i)
Next
```
