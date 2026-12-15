---
id: command.paintmesh
kind: command
title: PaintMesh
symbol: PaintMesh
category: commands/3d/brushes
summary: Replaces the material of every existing surface in a mesh.
compat: original
see: [command.paintsurface, command.paintentity, command.getsurfacebrush, command.loadmesh]
aliases: [all surfaces, replace materials, mesh colour]
---

## Syntax

```blitz
PaintMesh mesh, brush
```

## Parameters

| Parameter | Description |
| --- | --- |
| mesh | A mesh entity such as a cube or a model returned by `LoadMesh`. |
| brush | A brush handle, for example from `CreateBrush`. |

Each surface receives a copy of the brush, replacing its previous colours, textures and effects. The entity material still applies on top. To tint a model while keeping its different surface materials, use `PaintEntity`.

Meshes created with `CopyEntity` can share surface data. Use `CopyMesh` when you need independent surfaces.

## Errors

Passing another kind of entity stops the program with `Entity is not a mesh`.

## Example

Paint both meshes white. The second cube keeps its blue entity tint because the brush only replaces the surface materials.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
camera = CreateCamera()
a = CreateCube()
b = CreateCube()
PositionEntity a,-1.4,0,6
PositionEntity b,1.4,0,6
EntityColor b,40,130,255
paint = CreateBrush()
BrushFX paint,1
PaintMesh a,paint
PaintMesh b,paint
FreeBrush paint
RenderWorld
Flip
WaitKey
End
```
