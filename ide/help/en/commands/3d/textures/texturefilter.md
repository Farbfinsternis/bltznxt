---
id: command.texturefilter
kind: command
title: TextureFilter
symbol: TextureFilter
category: commands/3d/textures
summary: Adds flags to every texture loaded later whose file name contains a text.
compat: original
see: [command.cleartexturefilters, command.loadtexture]
aliases: [auto flags, masked by name, mipmap]
---

## Syntax

```blitz
TextureFilter match_text$[, texture_flags]
```

## Parameters

| Parameter | Description |
|---|---|
| match_text$ | Part of the file name, without regard to case; "" matches every file. |
| texture_flags | Optional. The flags to add, as with `LoadTexture`. Default 1. |

## Returns

Nothing. It applies to `LoadTexture`, `LoadAnimTexture`, `LoadBrush`, `LoadSprite` and the textures of loaded models, not to `CreateTexture`. The default filter is `TextureFilter "", 1 + 8`, which mipmaps everything; `Graphics3D` restores it.

## Errors

None.

## Example

Every texture whose name contains "_mask" is loaded masked, also those inside models.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
TextureFilter "_mask", 4
fence = LoadTexture("fence_mask.png")
If fence = 0 Then RuntimeError "Cannot load fence_mask.png"
RenderWorld
Flip
WaitKey
End
```
