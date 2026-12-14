---
id: command.gfxdrivername
kind: command
title: GfxDriverName
symbol: GfxDriverName
category: commands/2d/graphics
summary: Returns the name of a graphics driver.
compat: original
since: 0.11.0
see: [command.countgfxdrivers, command.setgfxdriver]
aliases: [graphics card name, display name]
---

## Syntax

```blitz
name$ = GfxDriverName(driver)
```

## Parameters

| Parameter | Description |
|---|---|
| driver | Driver number from 1 to `CountGfxDrivers()`. |

## Returns

"Primary Display Driver" for driver 1, the name of the graphics card for the others (on Linux the name of the display); an empty string outside the range. Blitz3D gives the first name in the language of Windows.

## Example

```blitz
Print "Main driver: " + GfxDriverName(1)
```
