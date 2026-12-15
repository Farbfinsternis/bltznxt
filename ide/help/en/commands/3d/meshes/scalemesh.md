---
id: command.scalemesh
kind: command
title: ScaleMesh
symbol: ScaleMesh
category: commands/3d/meshes
summary: Scales all vertices of a mesh.
compat: original
see: [command.positionmesh, command.rotatemesh, command.fitmesh, command.positionentity]
aliases: [transform vertices, pivot point, origin]
---

## Syntax

```blitz
ScaleMesh mesh, x_scale#, y_scale#, z_scale#
```

## Parameters

| Parameter | Description |
|---|---|
| mesh | A mesh. |
| x_scale#, y_scale#, z_scale# | The factors per axis. |

## Returns

Nothing. Unlike `ScaleEntity` the geometry itself changes, so `MeshWidth` and collisions see the new size. The normals are not recalculated: after scaling the axes differently call `UpdateNormals` for correct lighting.

## Errors

Runtime error `Entity does not exist` if `mesh` is not valid, and `Entity is not a mesh` if it is another kind of entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
plank = CreateCube() : PositionEntity plank, 0, 0, 6
ScaleMesh plank, 3, 0.2, 1
While Not KeyHit(1)
    TurnEntity plank, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
