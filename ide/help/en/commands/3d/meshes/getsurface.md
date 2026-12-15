---
id: command.getsurface
kind: command
title: GetSurface
symbol: GetSurface
category: commands/3d/meshes
summary: Returns a surface of a mesh by its number.
compat: changed
see: [command.countsurfaces, command.countvertices, command.vertexx]
aliases: [surface by index]
---

## Syntax

```blitz
surface = GetSurface(mesh, index)
```

## Parameters

| Parameter | Description |
|---|---|
| mesh | A mesh. |
| index | From 1 to `CountSurfaces(mesh)`. |

## Returns

The surface. The same surface always gives the same handle.

## Errors

Runtime error `Entity does not exist` if `mesh` is not valid, and `Entity is not a mesh` if it is another kind of entity. Runtime error `Surface Index out of range` for other indexes.

## Differences to Blitz3D

Blitz3D checks the index only in debug mode and otherwise returns garbage; BLTZNXT always checks.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
surf = GetSurface(cube, 1)
RenderWorld
Text 10, 10, CountVertices(surf) + " vertices, " + CountTriangles(surf) + " triangles"
Flip
WaitKey
End
```
