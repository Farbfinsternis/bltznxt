---
id: command.setgfxdriver
kind: command
title: SetGfxDriver
symbol: SetGfxDriver
category: commands/2d/graphics
summary: Selects a graphics driver; BLTZNXT only remembers the choice.
compat: changed
see: [command.countgfxdrivers]
aliases: [select graphics card, choose monitor]
---

## Syntax

```blitz
SetGfxDriver driver
```

## Parameters

| Parameter | Description |
|---|---|
| driver | Driver number from 1 to `CountGfxDrivers()`. |

## Returns

Nothing.

## Differences to Blitz3D

In Blitz3D the driver decides on which display the full screen opens. BLTZNXT always uses the display the window is on and only remembers the value.

## Example

```blitz
SetGfxDriver 1
Graphics 640, 480, 0, 2
Text 10, 10, "Driver 1"
WaitKey
End
```
