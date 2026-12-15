---
id: command.freetexture
kind: command
title: FreeTexture
symbol: FreeTexture
category: commands/3d/textures
summary: Frees a texture handle.
compat: original
see: [command.loadtexture, command.createtexture]
aliases: [delete texture, unload]
---

## Syntax

```blitz
FreeTexture texture
```

## Parameters

| Parameter | Description |
|---|---|
| texture | The texture; 0 is ignored. |

## Returns

Nothing. The handle is invalid afterwards, but entities, brushes and surfaces that use the texture keep it: the image is released when the last of them is gone.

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
FreeTexture tex   ; the cube keeps its texture
While Not KeyHit(1)
    TurnEntity cube, 0.5, 1, 0
    RenderWorld
    Flip
Wend
End
```
