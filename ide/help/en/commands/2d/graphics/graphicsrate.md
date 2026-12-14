---
id: command.graphicsrate
kind: command
title: GraphicsRate
symbol: GraphicsRate
category: commands/2d/graphics
summary: Returns the refresh rate of the display the window is on.
compat: new
see: [command.flip, command.vwait]
aliases: [refresh rate, hz, frame rate]
---

## Syntax

```blitz
hz = GraphicsRate()
```

## Returns

The refresh rate in Hertz of the display that shows the window, for example 60 or 144; 0 before `Graphics`. `Flip` waits for this rate.

## Differences to Blitz3D

Blitz3D does not have `GraphicsRate`.

## Example

```blitz
Graphics 640, 480, 0, 2
Text 10, 10, "The display runs at " + GraphicsRate() + " Hz"
WaitKey
End
```
