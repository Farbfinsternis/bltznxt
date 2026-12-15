---
id: command.meshesintersect
kind: command
title: MeshesIntersect
symbol: MeshesIntersect
category: commands/3d/meshes
summary: Returns 1 if two meshes overlap.
compat: original
see: [command.entitycollided, command.entitydistance]
aliases: [overlap, triangle test, intersection]
---

## Syntax

```blitz
overlap = MeshesIntersect(mesh_a, mesh_b)
```

## Parameters

| Parameter | Description |
|---|---|
| mesh_a, mesh_b | Two meshes, in their present positions in the world. |

## Returns

1 if any triangle of one mesh cuts a triangle of the other, otherwise 0. A mesh fully inside the other without touching its surface gives 0. It tests every triangle pair and is slow for large meshes; for moving objects use collisions.

## Errors

Runtime error `Entity does not exist` or `Entity is not a mesh` if one of them is not a valid mesh.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
a = CreateCube() : PositionEntity a, -3, 0, 8
b = CreateSphere() : PositionEntity b, 0, 0, 8
While Not KeyHit(1)
    MoveEntity a, 0.02, 0, 0
    RenderWorld
    If MeshesIntersect(a, b) Then Text 10, 10, "Overlap"
    Flip
Wend
End
```
