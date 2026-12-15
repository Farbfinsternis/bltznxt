---
id: command.scaletexture
kind: command
title: ScaleTexture
symbol: ScaleTexture
category: commands/3d/textures
summary: Scales a texture on the surfaces that use it.
compat: original
see: [command.positiontexture, command.rotatetexture, command.vertextexcoords]
aliases: [tile, repeat texture, texture size]
---

## Syntax

```blitz
ScaleTexture texture, u_scale#, v_scale#
```

## Parameters

| Parameter | Description |
|---|---|
| texture | A texture. |
| u_scale#, v_scale# | The texture coordinates are divided by these: 2 makes the texture twice as large, 0.25 repeats it four times. |

## Returns

Nothing. It applies wherever the texture is used. The order is: rotation, then scale, then position.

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
ScaleTexture tex, 0.5, 0.5   ; repeat twice
While Not KeyHit(1)
    TurnEntity cube, 0.5, 1, 0
    RenderWorld
    Flip
Wend
End
```
