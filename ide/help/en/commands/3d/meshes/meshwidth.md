---
id: command.meshwidth
kind: command
title: MeshWidth
symbol: MeshWidth
category: commands/3d/meshes
summary: Returns the width (extent along x) of a mesh.
compat: original
see: [command.meshheight, command.meshdepth, command.fitmesh]
aliases: [size, bounding box, dimensions]
---

## Syntax

```blitz
size# = MeshWidth(mesh)
```

## Parameters

| Parameter | Description |
|---|---|
| mesh | A mesh. |

## Returns

The width (extent along x) of the box around all vertices, in mesh coordinates: `ScaleMesh` changes it, `ScaleEntity` does not.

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
Text 10, 10, MeshWidth(cube) + " x " + MeshHeight(cube) + " x " + MeshDepth(cube)
Flip
WaitKey
End
```
