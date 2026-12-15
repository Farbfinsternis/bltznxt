---
id: command.textureheight
kind: command
title: TextureHeight
symbol: TextureHeight
category: commands/3d/textures
summary: Returns the height of a texture.
compat: original
see: [command.texturewidth, command.createtexture]
aliases: [texture size]
---

## Syntax

```blitz
height = TextureHeight(texture)
```

## Parameters

| Parameter | Description |
|---|---|
| texture | A texture. |

## Returns

The height in pixels, after rounding up to a power of two.

## Errors

Runtime error `Texture does not exist` if `texture` is not a valid texture.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
tex = CreateTexture(100, 60)
RenderWorld
Text 10, 10, TextureWidth(tex) + " x " + TextureHeight(tex)
Flip
WaitKey
End
```
