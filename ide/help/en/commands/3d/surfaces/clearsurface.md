---
id: command.clearsurface
kind: command
title: ClearSurface
symbol: ClearSurface
category: commands/3d/surfaces
summary: Removes the vertices and triangles of a surface.
compat: original
see: [command.addvertex, command.addtriangle]
aliases: [reset surface, rebuild]
---

## Syntax

```blitz
ClearSurface surface[, clear_vertices][, clear_triangles]
```

## Parameters

| Parameter | Description |
|---|---|
| surface | A surface from `CreateSurface` or `GetSurface`. |
| clear_vertices | Optional. True (default) removes all vertices. |
| clear_triangles | Optional. True (default) removes all triangles. |

## Returns

Nothing. The surface and its brush stay, ready to be filled again, for geometry that changes every frame.

## Errors

None.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
mesh = CreateMesh() : PositionEntity mesh, 0, 0, 4 : EntityFX mesh, 16
surf = CreateSurface(mesh)
t# = 0
While Not KeyHit(1)
    t = t + 2
    ClearSurface surf
    v0 = AddVertex(surf, -1, -1, 0)
    v1 = AddVertex(surf, Sin(t), 1, 0)
    v2 = AddVertex(surf, 1, -1, 0)
    AddTriangle surf, v0, v1, v2
    RenderWorld
    Flip
Wend
End
```
