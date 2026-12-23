---
id: command.loadtexture
kind: command
title: LoadTexture
symbol: LoadTexture
category: commands/3d/textures
summary: Loads an image file as a texture.
compat: original
see: [command.entitytexture, command.createtexture, command.loadanimtexture, command.texturefilter, command.freetexture]
aliases: [load image, skin, material, bmp, png, jpg]
---

## Syntax

```blitz
texture = LoadTexture(file$[, flags])
```

## Parameters

| Parameter | Description |
|---|---|
| file$ | A .bmp, .png, .jpg, .tga or other common image file. |
| flags | Optional. 1 = color (default), 2 = alpha, 4 = masked: black becomes transparent, 8 = mipmapped, 16 = clamp u, 32 = clamp v, 64 = sphere map (environment reflection), 128 = cube map, 256 = keep in video memory, 512 = force 16 bit. Combine them with `Or`. |

## Returns

The texture, or 0 if the file cannot be loaded; the reason is written to the console. Width and height are rounded up to powers of two, and the image is stretched to that size. The flags of matching `TextureFilter` entries are added; by default every texture is mipmapped. With flag 4 or 2 the black parts or the alpha channel of the image make the texture transparent.

Loading the same file with the same flags again gives a new handle to the same image, as long as a texture, brush or entity still uses it. Drawing into one with `TextureBuffer`, `SetCubeFace` and `SetCubeMode` then affect both; `TextureBlend`, `TextureCoords`, scale, position and rotation belong to each handle. For an independent copy, use `CreateTexture` and `CopyRect`.

For a cube map (flag 128) the image holds six faces of equal width side by side, in the order of `SetCubeFace`: left, forward, right, backward, up, down. If the width cannot be divided by six, the result is 0.

## Errors

None; check the result for 0.

## Example

Needs an image `wood.png` in the program folder.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
tex = LoadTexture("wood.png")
If tex = 0 Then RuntimeError "Cannot load wood.png"
EntityTexture cube, tex
While Not KeyHit(1)
    TurnEntity cube, 0.5, 1, 0
    RenderWorld
    Flip
Wend
End
```
