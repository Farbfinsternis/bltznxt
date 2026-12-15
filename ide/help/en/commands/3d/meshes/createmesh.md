---
id: command.createmesh
kind: command
title: CreateMesh
symbol: CreateMesh
category: commands/3d/meshes
summary: Creates an empty mesh to build geometry in.
compat: original
see: [command.createsurface, command.addvertex, command.addtriangle]
aliases: [new mesh, procedural, custom geometry]
---

## Syntax

```blitz
mesh = CreateMesh([parent])
```

## Parameters

| Parameter | Description |
|---|---|
| parent | Optional. Parent entity; default 0, none. |

## Returns

The new mesh, without surfaces. Add a surface with `CreateSurface`, then vertices and triangles.

## Errors

Runtime error `Parent entity does not exist` if `parent` is not 0 and not valid.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
mesh = CreateMesh()
surf = CreateSurface(mesh)
v0 = AddVertex(surf, -1, 1, 0)
v1 = AddVertex(surf, 1, 1, 0)
v2 = AddVertex(surf, 0, -1, 0)
AddTriangle surf, v0, v1, v2
UpdateNormals mesh
PositionEntity mesh, 0, 0, 4
While Not KeyHit(1)
    TurnEntity mesh, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
