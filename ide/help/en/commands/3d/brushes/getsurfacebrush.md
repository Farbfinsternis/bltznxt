---
id: command.getsurfacebrush
kind: command
title: GetSurfaceBrush
symbol: GetSurfaceBrush
category: commands/3d/brushes
summary: Copies a single surface material into a new brush handle.
compat: original
see: [command.paintsurface, command.getentitybrush, command.getbrushtexture, command.freebrush]
aliases: [copy surface, inspect material, mesh texture]
---

## Syntax

```blitz
brush = GetSurfaceBrush(surface)
```

## Parameters

| Parameter | Description |
| --- | --- |
| surface | A surface handle from `GetSurface` or `CreateSurface`. |

## Returns

A new brush containing the surface settings before the entity material is applied. An invalid surface handle returns 0.

Use `GetBrushTexture` to inspect a texture layer or `PaintSurface` to apply the copy elsewhere. Changing the copy leaves the original surface alone. Release the copy with `FreeBrush`.

## Example

Give the first cube a white surface and a red entity tint. Copy just its surface to the second cube. The second cube stays white.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
camera = CreateCamera()
a = CreateCube()
b = CreateCube()
PositionEntity a,-1.4,0,6
PositionEntity b,1.4,0,6
paint = CreateBrush()
BrushFX paint,1
PaintMesh a,paint
FreeBrush paint
EntityColor a,255,50,50
saved = GetSurfaceBrush(GetSurface(a,1))
If saved <> 0 Then
    PaintSurface GetSurface(b,1),saved
    FreeBrush saved
EndIf
RenderWorld
Flip
WaitKey
End
```
