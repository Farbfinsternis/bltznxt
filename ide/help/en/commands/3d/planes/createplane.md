---
id: command.createplane
kind: command
title: CreatePlane
symbol: CreatePlane
category: commands/3d/planes
summary: Creates an endless flat plane, for a ground or a sea.
compat: original
see: [command.entitytexture, command.createmirror, command.createterrain]
aliases: [ground, floor, infinite plane, ocean]
---

## Syntax

```blitz
plane = CreatePlane([segments][, parent])
```

## Parameters

| Parameter | Description |
|---|---|
| segments | Optional. Detail from 1 to 20, default 1. More segments light and fog it more evenly. |
| parent | Optional. Parent entity; default 0. |

## Returns

The plane: y = 0 in its own space, endless in x and z, facing +y. It is invisible from below. A texture repeats once per unit; scale it with `ScaleTexture` or `ScaleEntity`. With collision method 2 it is a solid floor. It is a model, but not a mesh.

## Errors

Runtime error `Illegal number of segments` outside 1 to 20, `Parent entity does not exist` for an invalid parent.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
PositionEntity cam, 0, 2, 0
ground = CreatePlane()
tex = CreateTexture(64, 64)
SetBuffer TextureBuffer(tex)
For y = 0 To 7 : For x = 0 To 7
    Color ((x + y) Mod 2) * 255, 128, 0
    Rect x * 8, y * 8, 8, 8
Next : Next
SetBuffer BackBuffer()
ScaleTexture tex, 4, 4
EntityTexture ground, tex
While Not KeyHit(1)
    MoveEntity cam, 0, 0, 0.05
    RenderWorld
    Flip
Wend
End
```
