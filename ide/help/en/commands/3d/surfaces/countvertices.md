---
id: command.countvertices
kind: command
title: CountVertices
symbol: CountVertices
category: commands/3d/surfaces
summary: Returns the number of vertices of a surface.
compat: original
see: [command.counttriangles, command.getsurface]
aliases: [vertex count]
---

## Syntax

```blitz
count = CountVertices(surface)
```

## Parameters

| Parameter | Description |
|---|---|
| surface | A surface from `CreateSurface` or `GetSurface`. |

## Returns

The number of vertices; the last has the number `count - 1`.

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
Text 10, 10, CountVertices(GetSurface(cube, 1)) + " vertices"
Flip
WaitKey
End
```
