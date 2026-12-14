---
id: command.vwait
kind: command
title: VWait
symbol: VWait
category: commands/2d/graphics
summary: Waits until the display starts its next picture.
compat: original
see: [command.flip, command.graphicsrate]
aliases: [vertical blank, vsync, wait frame]
---

## Syntax

```blitz
VWait [frames]
```

## Parameters

| Parameter | Description |
|---|---|
| frames | Optional. Ignored, as in Blitz3D: `VWait` always waits for one refresh. |

## Returns

Nothing. The program waits until the next refresh of the display and handles the window events.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer FrontBuffer()
For i = 1 To 60
    VWait
    Plot i * 10, 240
Next
WaitKey
End
```
