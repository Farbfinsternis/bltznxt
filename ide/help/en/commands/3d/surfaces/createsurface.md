---
id: command.createsurface
kind: command
title: CreateSurface
symbol: CreateSurface
category: commands/3d/surfaces
summary: Adds a new, empty surface to a mesh.
compat: original
see: [command.addvertex, command.addtriangle, command.getsurface, command.paintsurface]
aliases: [new surface, material group]
---

## Syntax

```blitz
surface = CreateSurface(mesh[, brush])
```

## Parameters

| Parameter | Description |
|---|---|
| mesh | The mesh. |
| brush | Optional. A brush whose color, texture and effects the surface gets. Default 0, plain white. |

## Returns

The new surface. A surface is a group of vertices and triangles drawn with one brush; use several when parts need different textures.

## Errors

Runtime error `Entity is not a mesh` for another entity, `Brush does not exist` for an invalid brush.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
mesh = CreateMesh() : PositionEntity mesh, 0, 0, 4
surf = CreateSurface(mesh)
v0 = AddVertex(surf, -1, -1, 0, 0, 1)
v1 = AddVertex(surf, 0, 1, 0, 0.5, 0)
v2 = AddVertex(surf, 1, -1, 0, 1, 1)
AddTriangle surf, v0, v1, v2
UpdateNormals mesh
While Not KeyHit(1)
    TurnEntity mesh, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
