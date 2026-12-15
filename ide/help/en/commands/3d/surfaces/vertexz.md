---
id: command.vertexz
kind: command
title: VertexZ
symbol: VertexZ
category: commands/3d/surfaces
summary: Returns the z coordinate of a vertex.
compat: original
see: [command.vertexx, command.vertexy, command.vertexz, command.vertexcoords, command.tformpoint]
aliases: [read vertex]
---

## Syntax

```blitz
value# = VertexZ(surface, index)
```

## Parameters

| Parameter | Description |
|---|---|
| surface | A surface from `CreateSurface` or `GetSurface`. |
| index | Vertex number, from 0 to `CountVertices(surface) - 1`. |

## Returns

The z coordinate in mesh coordinates.

## Errors

Runtime error `Vertex index out of range` if `index` is not a vertex of the surface.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
surf = GetSurface(cube, 1)
RenderWorld
Text 10, 10, "VertexZ of vertex 0: " + VertexZ(surf, 0)
Flip
WaitKey
End
```
