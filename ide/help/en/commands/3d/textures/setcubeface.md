---
id: command.setcubeface
kind: command
title: SetCubeFace
symbol: SetCubeFace
category: commands/3d/textures
summary: Chooses which face of a cube map texture TextureBuffer draws into.
compat: changed
see: [command.createtexture, command.setcubemode]
aliases: [cube map, environment map, reflection]
---

## Syntax

```blitz
SetCubeFace texture, face
```

## Parameters

| Parameter | Description |
|---|---|
| texture | A texture created with flag 128. |
| face | 0 = left (-x), 1 = forward (+z), 2 = right (+x), 3 = backward (-z), 4 = up (+y), 5 = down (-y). |

## Returns

Nothing.

## Errors

Runtime error `Texture does not exist` if `texture` is not a valid texture.

## Differences to Blitz3D

Cube maps are not supported yet: the command checks the texture and does nothing else.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
env = CreateTexture(64, 64, 1 Or 128)
For face = 0 To 5
    SetCubeFace env, face
    SetBuffer TextureBuffer(env)
    ClsColor face * 40, 100, 255 - face * 40 : Cls
Next
SetBuffer BackBuffer()
RenderWorld
Flip
WaitKey
End
```
