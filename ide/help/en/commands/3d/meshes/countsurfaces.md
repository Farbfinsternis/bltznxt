---
id: command.countsurfaces
kind: command
title: CountSurfaces
symbol: CountSurfaces
category: commands/3d/meshes
summary: Returns the number of surfaces of a mesh.
compat: original
see: [command.getsurface, command.createsurface]
aliases: [surfaces, materials count]
---

## Syntax

```blitz
count = CountSurfaces(mesh)
```

## Parameters

| Parameter | Description |
|---|---|
| mesh | A mesh. |

## Returns

The number of surfaces. A loaded model has one per material.

## Errors

Runtime error `Entity does not exist` if `mesh` is not valid, and `Entity is not a mesh` if it is another kind of entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
RenderWorld
Text 10, 10, "Surfaces: " + CountSurfaces(cube)
Flip
WaitKey
End
```
