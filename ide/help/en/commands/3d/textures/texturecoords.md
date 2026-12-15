---
id: command.texturecoords
kind: command
title: TextureCoords
symbol: TextureCoords
category: commands/3d/textures
summary: Chooses which texture coordinate set of the vertices a texture uses.
compat: original
see: [command.vertextexcoords, command.textureblend]
aliases: [uv set, second uv, lightmap uv]
---

## Syntax

```blitz
TextureCoords texture, coords
```

## Parameters

| Parameter | Description |
|---|---|
| texture | A texture. |
| coords | 0 = the first set (default), 1 = the second set, for example light maps with their own layout. |

## Returns

Nothing.

## Errors

Runtime error `Texture does not exist` if `texture` is not a valid texture.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
tex = CreateTexture(64, 64)
SetBuffer TextureBuffer(tex)
For y = 0 To 7 : For x = 0 To 7
    Color ((x + y) Mod 2) * 255, 128, 0
    Rect x * 8, y * 8, 8, 8
Next : Next
SetBuffer BackBuffer()
EntityTexture cube, tex
TextureCoords tex, 1
surf = GetSurface(cube, 1)
For v = 0 To CountVertices(surf) - 1
    VertexTexCoords surf, v, VertexU(surf, v) * 3, VertexV(surf, v) * 3, 0, 1
Next
While Not KeyHit(1)
    TurnEntity cube, 0.5, 1, 0
    RenderWorld
    Flip
Wend
End
```
