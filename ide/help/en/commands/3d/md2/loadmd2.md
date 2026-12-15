---
id: command.loadmd2
kind: command
title: LoadMD2
symbol: LoadMD2
category: commands/3d/md2
summary: Loads a Quake 2 model with its vertex animation.
compat: original
see: [command.animatemd2, command.md2animating, command.loadanimmesh]
aliases: [quake 2, md2, vertex animation]
---

## Syntax

```blitz
md2 = LoadMD2(file$[, parent])
```

## Parameters

| Parameter | Description |
|---|---|
| file$ | An .md2 file. |
| parent | Optional. Parent entity; default 0. |

## Returns

The model, or 0 if the file cannot be loaded. The skin is not loaded: give it a texture with `EntityTexture`. MD2 models are large; scale them down. They can be picked and collide like meshes, but the mesh commands do not work on them.

## Errors

Runtime error `Parent entity does not exist` if `parent` is not 0 and not valid.

## Example

Needs a Quake 2 model `knight.md2`.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
knight = LoadMD2("knight.md2")
If knight = 0 Then RuntimeError "Cannot load knight.md2"
PositionEntity knight, 0, 0, 80 : TurnEntity knight, 0, 90, 0
AnimateMD2 knight, 1, 0.2, 0, 39
While Not KeyHit(1)
    UpdateWorld
    RenderWorld
    Flip
Wend
End
```
