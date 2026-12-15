---
id: command.texturebuffer
kind: command
title: TextureBuffer
symbol: TextureBuffer
category: commands/3d/textures
summary: Returns the drawing buffer of a texture frame.
compat: original
see: [command.setbuffer, command.createtexture, command.copyrect]
aliases: [draw on texture, render to texture, paint]
---

## Syntax

```blitz
buffer = TextureBuffer(texture[, frame])
```

## Parameters

| Parameter | Description |
|---|---|
| texture | A texture. |
| frame | Optional. The frame, default 0. |

## Returns

A buffer for `SetBuffer`, `CopyRect`, `WritePixel` and the 2D drawing commands. Changes show from the next `RenderWorld` on. Afterwards switch back with `SetBuffer BackBuffer()`.

## Errors

Runtime error `Texture does not exist` if `texture` is not a valid texture.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
tex = CreateTexture(128, 128)
EntityTexture cube, tex
While Not KeyHit(1)
    SetBuffer TextureBuffer(tex)
    Color Rand(255), Rand(255), Rand(255)
    Oval Rand(128), Rand(128), 10, 10
    SetBuffer BackBuffer()
    TurnEntity cube, 0.5, 1, 0
    RenderWorld
    Flip
Wend
End
```
