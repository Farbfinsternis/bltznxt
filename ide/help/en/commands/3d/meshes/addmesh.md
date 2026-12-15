---
id: command.addmesh
kind: command
title: AddMesh
symbol: AddMesh
category: commands/3d/meshes
summary: Adds the geometry of one mesh to another.
compat: original
see: [command.copymesh, command.positionmesh]
aliases: [merge mesh, combine, batch]
---

## Syntax

```blitz
AddMesh source_mesh, dest_mesh
```

## Parameters

| Parameter | Description |
|---|---|
| source_mesh | The mesh to copy from; it stays unchanged. |
| dest_mesh | The mesh to add to. |

## Returns

Nothing. Each surface of the source goes into the surface of the target that has the same brush, or into a new one. The vertex coordinates are taken as they are, in mesh coordinates: position, rotation and scale of the source entity do not count, so move its vertices with `PositionMesh` first. Bones and morph targets are not copied.

## Errors

Runtime error `Entity does not exist` or `Entity is not a mesh` for an invalid mesh, and `A mesh cannot be added to itself` if both are the same.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
row = CreateMesh()
For i = -2 To 2
    part = CreateCube()
    PositionMesh part, i * 2.5, 0, 0
    AddMesh part, row
    FreeEntity part
Next
PositionEntity row, 0, 0, 12
RenderWorld
Text 10, 10, "One mesh, " + CountSurfaces(row) + " surface"
Flip
WaitKey
End
```
