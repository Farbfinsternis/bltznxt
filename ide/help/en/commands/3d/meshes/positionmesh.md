---
id: command.positionmesh
kind: command
title: PositionMesh
symbol: PositionMesh
category: commands/3d/meshes
summary: Moves all vertices of a mesh.
compat: original
see: [command.rotatemesh, command.scalemesh, command.fitmesh, command.positionentity]
aliases: [transform vertices, pivot point, origin]
---

## Syntax

```blitz
PositionMesh mesh, x#, y#, z#
```

## Parameters

| Parameter | Description |
|---|---|
| mesh | A mesh. |
| x#, y#, z# | The distance to move every vertex. |

## Returns

Nothing. Unlike `PositionEntity` this changes the geometry itself, so the origin of the entity, the point it turns around, moves relative to the mesh. All copies made with `CopyEntity` change too.

## Errors

Runtime error `Entity does not exist` if `mesh` is not valid, and `Entity is not a mesh` if it is another kind of entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
PositionMesh cube, 2, 0, 0   ; now it swings around a point beside it
While Not KeyHit(1)
    TurnEntity cube, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
