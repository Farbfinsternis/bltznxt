---
id: command.addvertex
kind: command
title: AddVertex
symbol: AddVertex
category: commands/3d/surfaces
summary: Adds a vertex to a surface.
compat: original
see: [command.addtriangle, command.vertexcoords, command.vertextexcoords, command.vertexcolor]
aliases: [new vertex, point, build mesh]
---

## Syntax

```blitz
index = AddVertex(surface, x#, y#, z#[, u#][, v#][, w#])
```

## Parameters

| Parameter | Description |
|---|---|
| surface | A surface from `CreateSurface` or `GetSurface`. |
| x#, y#, z# | Position in mesh coordinates. |
| u#, v# | Optional. Texture coordinates, set for both coordinate sets. Default 0. |
| w# | Optional. Ignored, as in Blitz3D. |

## Returns

The number of the new vertex, counted from 0, for `AddTriangle`. Normal 0, 0, 0 and color white: call `UpdateNormals` or set normals with `VertexNormal`.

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
    Flip
Wend
End
```
