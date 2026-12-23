---
id: command.textureblend
kind: command
title: TextureBlend
symbol: TextureBlend
category: commands/3d/textures
summary: Sets how a texture layer is mixed with the layers below it.
compat: original
see: [command.entitytexture, command.brushtexture, command.entityblend]
aliases: [multitexture, lightmap, detail texture, add]
---

## Syntax

```blitz
TextureBlend texture, blend
```

## Parameters

| Parameter | Description |
|---|---|
| texture | A texture. |
| blend | 0 = layer off, 1 = replace (with an alpha texture: blend by its alpha), 2 = multiply (default), 3 = add, 4 = Dot3 bump mapping, 5 = multiply twice, brightens as well as darkens. |

## Returns

Nothing. Layer 0 is mixed with the lit color of the surface, layer 1 with the result, and so on. A light map is usually layer 0 with blend 2 under the color texture, a detail texture layer 1 with blend 5.

Mode 4 reads the texture and the color below it as directions (0 to 255 stands for -1 to 1 in x, y and z) and gives the brightness of their dot product. The program supplies the light direction: as entity or vertex color, or as a layer below, such as a cube map of directions.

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
glow = CreateTexture(64, 64)
SetBuffer TextureBuffer(glow) : Color 0, 0, 120 : Rect 0, 0, 64, 64 : SetBuffer BackBuffer()
TextureBlend glow, 3
EntityTexture cube, tex, 0, 0
EntityTexture cube, glow, 0, 1
While Not KeyHit(1)
    TurnEntity cube, 0.5, 1, 0
    RenderWorld
    Flip
Wend
End
```
