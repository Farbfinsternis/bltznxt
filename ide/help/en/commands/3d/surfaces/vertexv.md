---
id: command.vertexv
kind: command
title: VertexV
symbol: VertexV
category: commands/3d/surfaces
summary: Returns the v texture coordinate of a vertex.
compat: original
see: [command.vertexu, command.vertexv, command.vertexw, command.vertextexcoords]
aliases: [read vertex]
---

## Syntax

```blitz
value# = VertexV(surface, index[, coord_set])
```

## Parameters

| Parameter | Description |
|---|---|
| surface | A surface from `CreateSurface` or `GetSurface`. |
| index | Vertex number, from 0 to `CountVertices(surface) - 1`. |
| coord_set | Optional. 0 (default) or 1. |

## Returns

The v coordinate of the given set.

## Errors

Runtime error `Vertex index out of range` if `index` is not a vertex of the surface. Runtime error `Texture coordinate set out of range` if `coord_set` is not 0 or 1.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
surf = GetSurface(cube, 1)
RenderWorld
Text 10, 10, "VertexV of vertex 0: " + VertexV(surf, 0)
Flip
WaitKey
End
```
