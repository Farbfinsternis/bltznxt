---
id: command.createtexture
kind: command
title: CreateTexture
symbol: CreateTexture
category: commands/3d/textures
summary: Creates an empty texture to draw into.
compat: changed
see: [command.texturebuffer, command.entitytexture, command.loadtexture]
aliases: [new texture, render target, procedural texture]
---

## Syntax

```blitz
texture = CreateTexture(width, height[, flags][, frames])
```

## Parameters

| Parameter | Description |
|---|---|
| width, height | Size in pixels, rounded up to powers of two: 30 x 20 gives 32 x 32. |
| flags | Optional. 1 = color (default), 2 = alpha, 4 = masked: black becomes transparent, 8 = mipmapped, 16 = clamp u, 32 = clamp v, 64 = sphere map (environment reflection), 128 = cube map, 256 = keep in video memory, 512 = force 16 bit. Combine them with `Or`. |
| frames | Optional. Number of frames. Default 1. |

## Returns

The texture, filled with opaque black. Draw into it through `TextureBuffer`; `TextureFilter` does not apply to it.

## Errors

Runtime error `Illegal number of texture frames` if `frames` is 0 or less.

## Differences to Blitz3D

Cube maps (flag 128) are not supported yet: such a texture is used as a plain texture. Sphere maps (flag 64) work.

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
While Not KeyHit(1)
    TurnEntity cube, 0.5, 1, 0
    RenderWorld
    Flip
Wend
End
```
