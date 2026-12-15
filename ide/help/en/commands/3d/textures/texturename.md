---
id: command.texturename
kind: command
title: TextureName
symbol: TextureName
category: commands/3d/textures
summary: Returns the file name a texture was loaded from.
compat: original
see: [command.loadtexture, command.getbrushtexture]
aliases: [texture file, path]
---

## Syntax

```blitz
name$ = TextureName(texture)
```

## Parameters

| Parameter | Description |
|---|---|
| texture | A texture. |

## Returns

The full path of the file, or "" for a texture from `CreateTexture` or an empty brush layer. Useful with `GetBrushTexture` to find out which textures a loaded model uses.

## Errors

Runtime error `Texture does not exist` if `texture` is not a valid texture.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
tex = CreateTexture(16, 16)
RenderWorld
Text 10, 10, "[" + TextureName(tex) + "]"
Flip
WaitKey
End
```
