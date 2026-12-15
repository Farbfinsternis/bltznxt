---
id: command.updatenormals
kind: command
title: UpdateNormals
symbol: UpdateNormals
category: commands/3d/meshes
summary: Calculates smooth normals for all vertices of a mesh.
compat: original
see: [command.vertexnormal, command.scalemesh, command.addtriangle]
aliases: [recalculate normals, smooth shading, lighting]
---

## Syntax

```blitz
UpdateNormals mesh
```

## Parameters

| Parameter | Description |
|---|---|
| mesh | A mesh. |

## Returns

Nothing. Each vertex gets the average of the normals of the triangles around it, also of vertices at the same position in the same surface; a cube gets rounded shading this way. Call it after building or changing geometry, because lighting depends on the normals.

## Errors

Runtime error `Entity does not exist` if `mesh` is not valid, and `Entity is not a mesh` if it is another kind of entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
ball = CreateSphere(12) : PositionEntity ball, 0, 0, 4
surf = GetSurface(ball, 1)
For v = 0 To CountVertices(surf) - 1
    f# = 1 + Rnd(-0.1, 0.1)
    VertexCoords surf, v, VertexX(surf, v) * f, VertexY(surf, v) * f, VertexZ(surf, v) * f
Next
UpdateNormals ball
While Not KeyHit(1)
    TurnEntity ball, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
