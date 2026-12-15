---
id: command.vertexalpha
kind: command
title: VertexAlpha
symbol: VertexAlpha
category: commands/3d/surfaces
summary: Returns the alpha of a vertex.
compat: original
see: [command.vertexred, command.vertexgreen, command.vertexblue, command.vertexalpha, command.vertexcolor]
aliases: [read vertex]
---

## Syntax

```blitz
value# = VertexAlpha(surface, index)
```

## Parameters

| Parameter | Description |
|---|---|
| surface | A surface from `CreateSurface` or `GetSurface`. |
| index | Vertex number, from 0 to `CountVertices(surface) - 1`. |

## Returns

Alpha, 0 to 1, in steps of 1/255: after `VertexColor` with 0.5 it returns 0.498039. Default 1.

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
Text 10, 10, "VertexAlpha of vertex 0: " + VertexAlpha(surf, 0)
Flip
WaitKey
End
```
