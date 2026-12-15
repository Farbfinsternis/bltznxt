---
id: command.vertexblue
kind: command
title: VertexBlue
symbol: VertexBlue
category: commands/3d/surfaces
summary: Returns the blue part of the color of a vertex.
compat: original
see: [command.vertexred, command.vertexgreen, command.vertexblue, command.vertexalpha, command.vertexcolor]
aliases: [read vertex]
---

## Syntax

```blitz
value# = VertexBlue(surface, index)
```

## Parameters

| Parameter | Description |
|---|---|
| surface | A surface from `CreateSurface` or `GetSurface`. |
| index | Vertex number, from 0 to `CountVertices(surface) - 1`. |

## Returns

Blue, 0 to 255. Default 255.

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
Text 10, 10, "VertexBlue of vertex 0: " + VertexBlue(surf, 0)
Flip
WaitKey
End
```
