---
id: command.freebrush
kind: command
title: FreeBrush
symbol: FreeBrush
category: commands/3d/brushes
summary: Releases a brush handle while leaving previously painted objects in place.
compat: original
see: [command.createbrush, command.loadbrush, command.getentitybrush, command.getsurfacebrush, command.getbrushtexture]
aliases: [release material, cleanup]
---

## Syntax

```blitz
FreeBrush brush
```

## Parameters

| Parameter | Description |
| --- | --- |
| brush | A brush handle, for example from `CreateBrush`. |

Release brushes created by `CreateBrush` and `LoadBrush`, including any copies returned by `GetEntityBrush` and `GetSurfaceBrush`. Painting copies the brush settings, so releasing the handle leaves the applied material intact.

A texture handle obtained separately with `GetBrushTexture` has its own lifetime. Release it with `FreeTexture`.

## Example

The cube stays blue even though the brush is released before the first frame.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
camera = CreateCamera()
box = CreateCube()
PositionEntity box,0,0,5
RotateEntity box,20,30,0
paint = CreateBrush(40,120,255)
BrushFX paint,1
PaintMesh box,paint
FreeBrush paint
paint = 0
RenderWorld
Flip
WaitKey
End
```
