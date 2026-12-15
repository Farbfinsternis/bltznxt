---
id: command.addtriangle
kind: command
title: AddTriangle
symbol: AddTriangle
category: commands/3d/surfaces
summary: Adds a triangle between three vertices of a surface.
compat: original
see: [command.addvertex, command.trianglevertex, command.counttriangles, command.flipmesh]
aliases: [face, polygon, build mesh]
---

## Syntax

```blitz
index = AddTriangle(surface, v0, v1, v2)
```

## Parameters

| Parameter | Description |
|---|---|
| surface | A surface from `CreateSurface` or `GetSurface`. |
| v0, v1, v2 | Vertex numbers as returned by `AddVertex`. |

## Returns

The number of the new triangle, counted from 0. The side from which the corners run clockwise is the front; the back is not drawn unless `EntityFX 16` is set. If a triangle stays invisible, swap two corners.

## Errors

None.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
mesh = CreateMesh() : PositionEntity mesh, 0, 0, 4
surf = CreateSurface(mesh)
v0 = AddVertex(surf, -1, -1, 0, 0, 1)
v1 = AddVertex(surf, 0, 1, 0, 0.5, 0)
v2 = AddVertex(surf, 1, -1, 0, 1, 1)
AddTriangle surf, v0, v1, v2
UpdateNormals mesh
While Not KeyHit(1)
    TurnEntity mesh, 0, 1, 0
    RenderWorld
    Text 10, 10, "The back side is not drawn"
    Flip
Wend
End
```
