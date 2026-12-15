---
id: command.entitytexture
kind: command
title: EntityTexture
symbol: EntityTexture
category: commands/3d/entity-control
summary: Puts a texture on a model.
compat: original
see: [command.loadtexture, command.createtexture, command.textureblend, command.brushtexture, command.entitycolor]
aliases: [skin, material, apply texture, multitexture]
---

## Syntax

```blitz
EntityTexture entity, texture[, frame][, index]
```

## Parameters

| Parameter | Description |
|---|---|
| entity | A model: a mesh, sprite, MD2 model, plane or terrain. |
| texture | A texture from `LoadTexture`, `LoadAnimTexture` or `CreateTexture`. |
| frame | Optional. Frame of an animated texture. Default 0. |
| index | Optional. Texture layer from 0 to 7 for multitexturing; the layers are combined with `TextureBlend`. Default 0. |

## Returns

Nothing. The texture covers the whole model and overrides the textures of its surfaces in that layer. It is mapped with the texture coordinates of the vertices.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity, and `Entity is not a model` if it is a pivot, camera, light or listener; models are meshes, sprites, MD2 models, planes and terrains. Runtime error `Texture does not exist` if `texture` is not a valid texture.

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
