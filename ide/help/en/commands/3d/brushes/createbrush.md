---
id: command.createbrush
kind: command
title: CreateBrush
symbol: CreateBrush
category: commands/3d/brushes
summary: Creates a reusable 3D material with an optional starting colour.
compat: original
see: [command.brushcolor, command.loadbrush, command.paintentity, command.paintmesh, command.paintsurface, command.freebrush]
aliases: [material, RGB, new brush]
---

## Syntax

```blitz
brush = CreateBrush([red#[, green#[, blue#]]])
```

## Parameters

| Parameter | Description |
| --- | --- |
| red#, green#, blue# | Colour components from 0 to 255. Each omitted component defaults to 255. |

## Returns

A new brush handle. The default brush is opaque white with no texture, shine or special effects. White preserves the original colours of a texture.

Use `PaintEntity`, `PaintMesh` or `PaintSurface` to apply the settings. Each call copies the material, so you can reuse the brush and release it with `FreeBrush` after the last application.

## Example

Both cubes use the same orange material. Effect 1 makes the colour visible without a light.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
camera = CreateCamera()
a = CreateCube()
b = CreateCube()
PositionEntity a,-1.4,0,6
PositionEntity b,1.4,0,6
paint = CreateBrush(255,140,30)
BrushFX paint,1
PaintEntity a,paint
PaintEntity b,paint
FreeBrush paint
RenderWorld
Flip
WaitKey
End
```
