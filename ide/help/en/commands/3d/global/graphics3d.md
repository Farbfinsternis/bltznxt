---
id: command.graphics3d
kind: command
title: Graphics3D
symbol: Graphics3D
category: commands/3d/global
summary: Opens the window or full screen for 3D (and 2D) drawing.
compat: original
see: [command.graphics, command.renderworld, command.createcamera, command.endgraphics]
aliases: [open 3d window, init 3d, opengl]
---

## Syntax

```blitz
Graphics3D width, height[, depth][, mode]
```

## Parameters

| Parameter | Description |
|---|---|
| width, height | Size of the picture in pixels. |
| depth | Optional. Color depth; BLTZNXT always draws in 32 bit. Default 0. |
| mode | Optional. The same modes as [Graphics](help:command.graphics): 0 = full screen (a window in a debug build), 1 = full screen, 2 = window, 3 = resizable window, 5 = double size window (BLTZNXT), 6 and 7 = like 2 and 3 but pausing without focus. Default 0. |

## Returns

Nothing. Afterwards the current buffer is the back buffer; draw the scene with `RenderWorld` and show it with `Flip`. All 2D commands work as after `Graphics`. Every `Graphics3D` frees the previous scene: entities, brushes, textures, collision rules and `LoaderMatrix` settings. BLTZNXT draws 3D with OpenGL 3.3.

## Differences to Blitz3D

Full screen keeps the desktop resolution and scales the picture with black borders. Blitz3D used Direct3D 7; colors read back from a rendered 3D picture can differ slightly.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
While Not KeyHit(1)
    TurnEntity cube, 1, 1, 0
    RenderWorld
    Flip
Wend
End
```
