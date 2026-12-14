---
id: command.scanline
kind: command
title: ScanLine
symbol: ScanLine
category: commands/2d/graphics
summary: Returns the line of the display that is being drawn at the moment, estimated from the time.
compat: changed
see: [command.vwait, command.flip]
aliases: [raster line, beam position]
---

## Syntax

```blitz
line = ScanLine()
```

## Returns

A line number from 0 to the height of the monitor minus 1, counted like the monitor, not the window.

## Differences to Blitz3D

Current hardware no longer reports the line. BLTZNXT computes it from the time within one refresh, so loops such as `While ScanLine() < 200 : Wend` still end.

## Example

```blitz
Graphics 640, 480, 0, 2
Text 10, 10, "Scan line now: " + ScanLine()
WaitKey
End
```
