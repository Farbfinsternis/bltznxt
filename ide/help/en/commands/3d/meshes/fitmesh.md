---
id: command.fitmesh
kind: command
title: FitMesh
symbol: FitMesh
category: commands/3d/meshes
summary: Scales and moves the vertices of a mesh so it fits into a box.
compat: original
see: [command.positionmesh, command.rotatemesh, command.scalemesh, command.positionentity]
aliases: [transform vertices, pivot point, origin]
---

## Syntax

```blitz
FitMesh mesh, x#, y#, z#, width#, height#, depth#[, uniform]
```

## Parameters

| Parameter | Description |
|---|---|
| mesh | A mesh. |
| x#, y#, z# | One corner of the target box. |
| width#, height#, depth# | The size of the box. |
| uniform | Optional. True keeps the proportions: one factor for all axes, and the mesh is centred in the box. Default False, which stretches it to fill the box exactly. |

## Returns

Nothing. Handy for loaded models of unknown size: `FitMesh m, -1, -1, -1, 2, 2, 2, True` makes any model about as large as a cube from `CreateCube`.

## Errors

Runtime error `Entity does not exist` if `mesh` is not valid, and `Entity is not a mesh` if it is another kind of entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
ball = CreateSphere() : PositionEntity ball, 0, 0, 6
FitMesh ball, -2, -0.5, -0.5, 4, 1, 1   ; squeeze it into a flat box
While Not KeyHit(1)
    TurnEntity ball, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
