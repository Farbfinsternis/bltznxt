---
id: command.copymesh
kind: command
title: CopyMesh
symbol: CopyMesh
category: commands/3d/meshes
summary: Creates an independent copy of the geometry of a mesh.
compat: original
see: [command.copyentity, command.addmesh]
aliases: [duplicate mesh, clone geometry]
---

## Syntax

```blitz
copy = CopyMesh(mesh[, parent])
```

## Parameters

| Parameter | Description |
|---|---|
| mesh | A mesh. |
| parent | Optional. Parent entity; default 0, none. |

## Returns

A new mesh with copies of all surfaces, at 0, 0, 0 without rotation or scale. Unlike `CopyEntity` its vertices can be changed without changing the original. Children and animation are not copied.

## Errors

Runtime error `Entity does not exist` if `mesh` is not valid, and `Entity is not a mesh` if it is another kind of entity. Runtime error `Parent entity does not exist` if `parent` is not 0 and not valid.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
a = CreateSphere() : PositionEntity a, -1.5, 0, 5
b = CopyMesh(a) : PositionEntity b, 1.5, 0, 5
ScaleMesh b, 1, 0.5, 1   ; only the copy is flattened
RenderWorld
Flip
WaitKey
End
```
