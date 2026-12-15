---
id: command.activetextures
kind: command
title: ActiveTextures
symbol: ActiveTextures
category: commands/3d/global
summary: Returns how many textures exist.
compat: original
see: [command.loadtexture, command.freetexture]
aliases: [texture count, memory, leak]
---

## Syntax

```blitz
n = ActiveTextures()
```

## Returns

The number of textures loaded or created and not freed; useful to find textures that a program forgets to free.

## Example

```blitz
Graphics3D 640, 480, 0, 2
tex = CreateTexture(64, 64)
Text 10, 10, ActiveTextures() + " texture(s)"
FreeTexture tex
Text 10, 30, ActiveTextures() + " after FreeTexture"
Flip
WaitKey
End
```
