---
id: command.brushshininess
kind: command
title: BrushShininess
symbol: BrushShininess
category: commands/3d/brushes
summary: Sets how strongly a brush reflects highlights from scene lights.
compat: original
see: [command.brushcolor, command.brushfx, command.paintentity]
aliases: [gloss, specular highlight, shiny]
---

## Syntax

```blitz
BrushShininess brush, shininess#
```

## Parameters

| Parameter | Description |
| --- | --- |
| brush | A brush handle, for example from `CreateBrush`. |
| shininess# | Use a value from 0 for a matte finish to 1 for a strong highlight. Default 0. |

A highlight depends on the light direction, surface normal and camera position. For a mesh, the renderer adds the shininess of the surface and entity brushes. Avoid full brightness when comparing lit materials.

## Example

Compare the matte sphere on the left with the glossy one on the right. Turn the light to move the highlight.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
camera = CreateCamera()
light = CreateLight()
RotateEntity light,20,25,0
a = CreateSphere(32)
b = CreateSphere(32)
PositionEntity a,-1.3,0,5
PositionEntity b,1.3,0,5
paint = CreateBrush(60,110,170)
PaintEntity a,paint
BrushShininess paint,1.0
PaintEntity b,paint
FreeBrush paint
RenderWorld
Flip
WaitKey
End
```
