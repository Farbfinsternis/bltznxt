---
id: command.vertexnormal
kind: command
title: VertexNormal
symbol: VertexNormal
category: commands/3d/surfaces
summary: Sets the normal of a vertex.
compat: original
see: [command.updatenormals, command.vertexnx]
aliases: [normal, lighting direction]
---

## Syntax

```blitz
VertexNormal surface, index, nx#, ny#, nz#
```

## Parameters

| Parameter | Description |
|---|---|
| surface | A surface from `CreateSurface` or `GetSurface`. |
| index | Vertex number, from 0 to `CountVertices(surface) - 1`. |
| nx#, ny#, nz# | The direction the surface faces at this vertex, length 1. |

## Returns

Nothing. Lighting and sphere mapping use the normal. A vertex number that does not exist is ignored.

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
For v = 0 To 2 : VertexNormal surf, v, 0, 0, -1 : Next
While Not KeyHit(1)
    TurnEntity mesh, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
