---
id: command.rotatemesh
kind: command
title: RotateMesh
symbol: RotateMesh
category: commands/3d/meshes
summary: Turns all vertices of a mesh.
compat: original
see: [command.positionmesh, command.scalemesh, command.fitmesh, command.positionentity]
aliases: [transform vertices, pivot point, origin]
---

## Syntax

```blitz
RotateMesh mesh, pitch#, yaw#, roll#
```

## Parameters

| Parameter | Description |
|---|---|
| mesh | A mesh. |
| pitch#, yaw#, roll# | The angles, as with `RotateEntity`. |

## Returns

Nothing. The vertices and normals are turned around the origin of the mesh; the rotation of the entity stays 0. Use it to fix a model that was exported lying on its side.

## Errors

Runtime error `Entity does not exist` if `mesh` is not valid, and `Entity is not a mesh` if it is another kind of entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cone = CreateCone() : PositionEntity cone, 0, 0, 5
RotateMesh cone, 90, 0, 0   ; tip points forward now
While Not KeyHit(1)
    TurnEntity cone, 0, 0, 1
    RenderWorld
    Flip
Wend
End
```
