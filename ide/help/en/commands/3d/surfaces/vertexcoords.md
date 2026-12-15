---
id: command.vertexcoords
kind: command
title: VertexCoords
symbol: VertexCoords
category: commands/3d/surfaces
summary: Moves a vertex.
compat: original
see: [command.vertexx, command.addvertex, command.updatenormals]
aliases: [move vertex, deform, wave]
---

## Syntax

```blitz
VertexCoords surface, index, x#, y#, z#
```

## Parameters

| Parameter | Description |
|---|---|
| surface | A surface from `CreateSurface` or `GetSurface`. |
| index | Vertex number, from 0 to `CountVertices(surface) - 1`. |
| x#, y#, z# | The new position in mesh coordinates. |

## Returns

Nothing. A vertex number that does not exist is ignored. Copies from `CopyEntity` change as well, since they share the geometry.

## Errors

None.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
PositionEntity cam, 0, 4, -6 : PointEntity cam, CreatePivot()
ball = CreateSphere(16)
surf = GetSurface(ball, 1)
t# = 0
While Not KeyHit(1)
    t = t + 3
    For v = 0 To CountVertices(surf) - 1
        x# = VertexX(surf, v) : z# = VertexZ(surf, v)
        VertexCoords surf, v, x, Sin(t + x * 90) * 0.3 + Sgn(VertexY(surf, v)) * 0.7, z
    Next
    RenderWorld
    Flip
Wend
End
```
