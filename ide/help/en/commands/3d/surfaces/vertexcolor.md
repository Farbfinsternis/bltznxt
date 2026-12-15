---
id: command.vertexcolor
kind: command
title: VertexColor
symbol: VertexColor
category: commands/3d/surfaces
summary: Sets the color and alpha of a vertex.
compat: original
see: [command.entityfx, command.vertexred, command.lightmesh]
aliases: [vertex colour, gradient, vertex alpha]
---

## Syntax

```blitz
VertexColor surface, index, red#, green#, blue#[, alpha#]
```

## Parameters

| Parameter | Description |
|---|---|
| surface | A surface from `CreateSurface` or `GetSurface`. |
| index | Vertex number, from 0 to `CountVertices(surface) - 1`. |
| red#, green#, blue# | The color, 0 to 255; values outside are clamped. |
| alpha# | Optional. 0 to 1, default 1. Stored in steps of 1/255. |

## Returns

Nothing. The colors only show with `EntityFX entity, 2`, the alpha with `EntityFX entity, 32`. Between the corners of a triangle the colors are blended.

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
VertexColor surf, v0, 255, 0, 0
VertexColor surf, v1, 0, 255, 0
VertexColor surf, v2, 0, 0, 255
EntityFX mesh, 1 Or 2
While Not KeyHit(1)
    TurnEntity mesh, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
