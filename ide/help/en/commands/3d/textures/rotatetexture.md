---
id: command.rotatetexture
kind: command
title: RotateTexture
symbol: RotateTexture
category: commands/3d/textures
summary: Turns a texture on the surfaces that use it.
compat: original
see: [command.scaletexture, command.positiontexture]
aliases: [rotate texture, spin]
---

## Syntax

```blitz
RotateTexture texture, angle#
```

## Parameters

| Parameter | Description |
|---|---|
| texture | A texture. |
| angle# | The angle in degrees. |

## Returns

Nothing. It turns around the texture coordinate 0, 0, the top left corner, not the centre; combine it with `PositionTexture` to turn around another point.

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
a# = 0
While Not KeyHit(1)
    a = a + 1
    RotateTexture tex, a
    RenderWorld
    Flip
Wend
End
```
