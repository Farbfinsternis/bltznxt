---
id: command.flip
kind: command
title: Flip
symbol: Flip
category: commands/2d/graphics
summary: Shows the back buffer on the screen.
compat: changed
see: [command.backbuffer, command.vwait, command.graphicsrate]
aliases: [swap buffers, present, vsync, frame]
---

## Syntax

```blitz
Flip [vwait]
```

## Parameters

| Parameter | Description |
|---|---|
| vwait | Optional. True waits for the next refresh of the display before showing, False shows at once. Default True. |

## Returns

Nothing. `Flip` also handles the window events and is the usual end of a game loop. With waiting, a loop runs at the refresh rate of the display, for example 60 times a second; `Flip 0` lets it run as fast as it can.

## Differences to Blitz3D

In a window `Flip` and `Flip 1` really wait for the display. Blitz3D did not on current Windows versions, so old games without their own timing ran with hundreds of frames a second.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
frames = 0 : start = MilliSecs()
While Not KeyHit(1)
    frames = frames + 1
    Cls
    Text 10, 10, "Frames per second: " + (frames * 1000 / (MilliSecs() - start + 1))
    Flip
Wend
End
```
