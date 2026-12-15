---
id: command.counttriangles
kind: command
title: CountTriangles
symbol: CountTriangles
category: commands/3d/surfaces
summary: Returns the number of triangles of a surface.
compat: original
see: [command.countvertices, command.trianglevertex]
aliases: [triangle count, polygon count]
---

## Syntax

```blitz
count = CountTriangles(surface)
```

## Parameters

| Parameter | Description |
|---|---|
| surface | A surface from `CreateSurface` or `GetSurface`. |

## Returns

The number of triangles.

## Errors

None.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
RenderWorld
Text 10, 10, CountTriangles(GetSurface(cube, 1)) + " triangles"
Flip
WaitKey
End
```
