---
id: command.positiontexture
kind: command
title: PositionTexture
symbol: PositionTexture
category: commands/3d/textures
summary: Shifts a texture on the surfaces that use it.
compat: original
see: [command.scaletexture, command.rotatetexture]
aliases: [scroll texture, offset, flowing water, conveyor]
---

## Syntax

```blitz
PositionTexture texture, u_offset#, v_offset#
```

## Parameters

| Parameter | Description |
|---|---|
| texture | A texture. |
| u_offset#, v_offset# | The offset in texture widths and heights; it is subtracted from the coordinates, so 0.25 moves the picture a quarter along +u. |

## Returns

Nothing. Changing the offset every frame scrolls the texture.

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
u# = 0
While Not KeyHit(1)
    u = u + 0.005
    PositionTexture tex, u, 0
    RenderWorld
    Flip
Wend
End
```
