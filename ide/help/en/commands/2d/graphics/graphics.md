---
id: command.graphics
kind: command
title: Graphics
symbol: Graphics
category: commands/2d/graphics
summary: Opens the graphics window or full screen for 2D drawing.
compat: changed
see: [command.endgraphics, command.setbuffer, command.flip, command.graphicswidth]
aliases: [open window, screen mode, resolution, fullscreen, windowed]
---

## Syntax

```blitz
Graphics width, height[, depth][, mode]
```

## Parameters

| Parameter | Description |
|---|---|
| width, height | Size of the picture in pixels. |
| depth | Optional. Colour depth; BLTZNXT always draws in 32 bit. Default 0. |
| mode | Optional. 0 = full screen, but a window in a debug build; 1 = full screen; 2 = window; 3 = window that can be resized, the picture is stretched; 5 = window twice the size, resizable (BLTZNXT); 6 = like 2 and 7 = like 3, but the program pauses while the window has no focus. Default 0. Other values stop with "Illegal Graphics mode". |

## Returns

Nothing. Afterwards the current buffer is [FrontBuffer](help:command.frontbuffer), the colour white, the clear colour black, the font the default font; `Origin` and `Viewport` are reset, the text cursor of `Print` is at the top left. Every `Graphics` frees all images and, if `Graphics3D` was open, all entities, brushes and textures. Fonts stay.

In full screen the program pauses while it does not have the focus. With the environment variable `BLTZNXT_WINDOWED=1` every mode opens a window.

## Differences to Blitz3D

The full screen keeps the resolution of the desktop; the picture is scaled to it with black borders, so the monitor does not switch modes. Mode 5 is new. The depth does not change the drawing.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    Text 320, 240, "Hello from a 640 x 480 window", True, True
    Flip
Wend
End
```
