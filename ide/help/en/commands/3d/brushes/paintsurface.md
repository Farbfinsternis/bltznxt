---
id: command.paintsurface
kind: command
title: PaintSurface
symbol: PaintSurface
category: commands/3d/brushes
summary: Replaces the material of one mesh surface with a copy of a brush.
compat: original
see: [command.getsurfacebrush, command.paintmesh, command.paintentity, command.createbrush]
aliases: [surface material, single surface, triangles]
---

## Syntax

```blitz
PaintSurface surface, brush
```

## Parameters

| Parameter | Description |
| --- | --- |
| surface | A surface handle from `GetSurface` or `CreateSurface`. |
| brush | A brush handle, for example from `CreateBrush`. |

A surface groups triangles that share a material. Changing one surface leaves other surfaces in the mesh alone. The entity colour, textures and effects still apply when the mesh is drawn.

Use `GetSurface(mesh, 1)` for the first surface. The surface handle is different from its index. An invalid surface or brush handle leaves the mesh unchanged.

## Example

Combine two cubes into one mesh. Giving the second cube a different surface colour before merging keeps its material separate. Only the first surface turns orange.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
camera = CreateCamera()
a = CreateCube()
b = CreateCube()
PositionMesh a,-1.4,0,0
PositionMesh b,1.4,0,0
paint = CreateBrush(40,130,255)
PaintMesh b,paint
AddMesh b,a
FreeEntity b
PositionEntity a,0,0,6
EntityFX a,1
BrushColor paint,255,140,30
PaintSurface GetSurface(a,1),paint
FreeBrush paint
RenderWorld
Flip
WaitKey
End
```
