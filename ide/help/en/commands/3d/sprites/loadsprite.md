---
id: command.loadsprite
kind: command
title: LoadSprite
symbol: LoadSprite
category: commands/3d/sprites
summary: Loads an image as a textured sprite.
compat: original
see: [command.createsprite, command.loadtexture, command.spriteviewmode]
aliases: [billboard, particle, tree, flare]
---

## Syntax

```blitz
sprite = LoadSprite(file$[, texture_flags][, parent])
```

## Parameters

| Parameter | Description |
|---|---|
| file$ | The image file. |
| texture_flags | Optional. Flags as with `LoadTexture`, default 1. They also choose how it is blended: with 4 it is masked and opaque, with 2 blended by alpha, otherwise added, which brightens like light. |
| parent | Optional. Parent entity; default 0. |

## Returns

The sprite, or 0 if the image cannot be loaded.

## Errors

Runtime error `Parent entity does not exist` if `parent` is not 0 and not valid.

## Example

Needs an image `flare.png`.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
spr = LoadSprite("flare.png")
If spr = 0 Then RuntimeError "Cannot load flare.png"
PositionEntity spr, 0, 0, 4
RenderWorld
Flip
WaitKey
End
```
