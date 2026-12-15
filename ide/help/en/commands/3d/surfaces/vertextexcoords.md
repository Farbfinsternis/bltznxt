---
id: command.vertextexcoords
kind: command
title: VertexTexCoords
symbol: VertexTexCoords
category: commands/3d/surfaces
summary: Sets the texture coordinates of a vertex.
compat: original
see: [command.vertexu, command.vertexv, command.texturecoords, command.addvertex]
aliases: [uv, uv mapping, texture mapping]
---

## Syntax

```blitz
VertexTexCoords surface, index, u#, v#[, w#][, coord_set]
```

## Parameters

| Parameter | Description |
|---|---|
| surface | A surface from `CreateSurface` or `GetSurface`. |
| index | Vertex number, from 0 to `CountVertices(surface) - 1`. |
| u#, v# | Position in the texture: 0, 0 is the top left corner, 1, 1 the bottom right; larger values repeat it. |
| w# | Optional. Ignored, as in Blitz3D. |
| coord_set | Optional. 0 (default) or 1, the coordinate set; `TextureCoords` chooses the set a texture uses. |

## Returns

Nothing. Only the given set changes. A vertex number that does not exist is ignored.

## Errors

None.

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
tex = CreateTexture(64, 64)
SetBuffer TextureBuffer(tex)
Color 255, 255, 0 : Rect 0, 0, 32, 32 : Rect 32, 32, 32, 32
SetBuffer BackBuffer()
EntityTexture mesh, tex
For v = 0 To 2 : VertexTexCoords surf, v, VertexU(surf, v) * 4, VertexV(surf, v) * 4 : Next   ; repeat 4 times
While Not KeyHit(1)
    TurnEntity mesh, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
