---
id: command.brushfx
kind: command
title: BrushFX
symbol: BrushFX
category: commands/3d/brushes
summary: Sets rendering effects such as full brightness and double-sided drawing on a brush.
compat: original
see: [command.brushblend, command.brushshininess, command.paintentity, command.paintsurface]
aliases: [fullbright, double sided, backface culling, flat shading]
---

## Syntax

```blitz
BrushFX brush, flags
```

## Parameters

| Parameter | Description |
| --- | --- |
| brush | A brush handle, for example from `CreateBrush`. |
| flags | Combine the required flags with `Or`. Use 0 to clear all effects on this brush. |

| Flag | Effect |
| --- | --- |
| 1 | Full brightness. Ignore scene lighting. |
| 2 | Use vertex colours. |
| 4 | Use flat shading. |
| 8 | Ignore fog. |
| 16 | Draw back faces as well as front faces. |
| 32 | Force alpha blending. |

Each call replaces the previous flags. The renderer combines the entity and surface flags with bitwise `Or`, so clearing a flag on the entity still leaves it active if the surface supplies it.

## Example

The green cube stays bright and clear in the fog. Remove flag 8 to let the fog affect it.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
camera = CreateCamera()
box = CreateCube()
PositionEntity box,0,0,5
RotateEntity box,20,30,0
CameraFogMode camera,1
CameraFogRange camera,1,7
CameraFogColor camera,140,140,140
paint = CreateBrush(30,220,90)
BrushFX paint,1 Or 8
PaintEntity box,paint
FreeBrush paint
RenderWorld
Flip
WaitKey
End
```
