---
id: command.cleartexturefilters
kind: command
title: ClearTextureFilters
symbol: ClearTextureFilters
category: commands/3d/textures
summary: Removes all texture filters, including the default one.
compat: original
see: [command.texturefilter]
aliases: [reset filters, no mipmaps]
---

## Syntax

```blitz
ClearTextureFilters
```

## Returns

Nothing. Without the default filter textures are no longer mipmapped automatically, so they look sharp but shimmer in the distance.

## Errors

None.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
ClearTextureFilters
TextureFilter "", 1   ; color only, no mipmaps
RenderWorld
Flip
WaitKey
End
```
