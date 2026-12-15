---
id: command.meshcullbox
kind: command
title: MeshCullBox
symbol: MeshCullBox
category: commands/3d/meshes
summary: Sets the box used to decide whether a mesh is in view.
compat: original
see: [command.entityinview, command.meshwidth]
aliases: [culling, frustum, bounding box]
---

## Syntax

```blitz
MeshCullBox mesh, x#, y#, z#, width#, height#, depth#
```

## Parameters

| Parameter | Description |
|---|---|
| mesh | A mesh. |
| x#, y#, z# | One corner, in mesh coordinates. |
| width#, height#, depth# | The size. |

## Returns

Nothing. `RenderWorld` skips a mesh whose box is outside the view. Normally the box around the vertices is used; set a larger one if bones or your own vertex changes move the mesh beyond it, so it is not cut off too early. `EntityInView` keeps using the real box.

## Errors

Runtime error `Entity does not exist` if `mesh` is not valid, and `Entity is not a mesh` if it is another kind of entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
MeshCullBox cube, -3, -3, -3, 6, 6, 6
While Not KeyHit(1)
    TurnEntity cube, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
