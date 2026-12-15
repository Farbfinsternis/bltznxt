---
id: command.meshdepth
kind: command
title: MeshDepth
symbol: MeshDepth
category: commands/3d/meshes
summary: Returns the depth (extent along z) of a mesh.
compat: original
see: [command.meshwidth, command.meshheight, command.fitmesh]
aliases: [size, bounding box, dimensions]
---

## Syntax

```blitz
size# = MeshDepth(mesh)
```

## Parameters

| Parameter | Description |
|---|---|
| mesh | A mesh. |

## Returns

The depth (extent along z) of the box around all vertices, in mesh coordinates: `ScaleMesh` changes it, `ScaleEntity` does not.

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
