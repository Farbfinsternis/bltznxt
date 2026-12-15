---
id: command.trianglevertex
kind: command
title: TriangleVertex
symbol: TriangleVertex
category: commands/3d/surfaces
summary: Returns the vertex at a corner of a triangle.
compat: original
see: [command.counttriangles, command.addtriangle, command.vertexx]
aliases: [triangle corner, face vertex]
---

## Syntax

```blitz
vertex = TriangleVertex(surface, triangle, corner)
```

## Parameters

| Parameter | Description |
|---|---|
| surface | A surface from `CreateSurface` or `GetSurface`. |
| triangle | Triangle number, from 0. |
| corner | 0, 1 or 2. |

## Returns

The vertex number, or 0 for a triangle or corner that does not exist.

## Errors

None.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
surf = GetSurface(cube, 1)
RenderWorld
For c = 0 To 2
    v = TriangleVertex(surf, 0, c)
    Text 10, 10 + c * 20, "Corner " + c + ": vertex " + v + " at " + VertexX(surf, v) + ", " + VertexY(surf, v) + ", " + VertexZ(surf, v)
Next
Flip
WaitKey
End
```
