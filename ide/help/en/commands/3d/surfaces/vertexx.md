---
id: command.vertexx
kind: command
title: VertexX
symbol: VertexX
category: commands/3d/surfaces
summary: Returns the x coordinate of a vertex.
compat: original
see: [command.vertexx, command.vertexy, command.vertexz, command.vertexcoords, command.tformpoint]
aliases: [read vertex]
---

## Syntax

```blitz
value# = VertexX(surface, index)
```

## Parameters

| Parameter | Description |
|---|---|
| surface | A surface from `CreateSurface` or `GetSurface`. |
| index | Vertex number, from 0 to `CountVertices(surface) - 1`. |

## Returns

The x coordinate in mesh coordinates; use `TFormPoint` to get it in the world.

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
Text 10, 10, "VertexX of vertex 0: " + VertexX(surf, 0)
Flip
WaitKey
End
```
