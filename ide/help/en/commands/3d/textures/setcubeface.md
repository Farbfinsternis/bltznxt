---
id: command.setcubeface
kind: command
title: SetCubeFace
symbol: SetCubeFace
category: commands/3d/textures
summary: Chooses which face of a cube map texture TextureBuffer draws into.
compat: original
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

Nothing. A new or loaded cube map starts with face 1. The choice also applies to a `TextureBuffer` you already hold.

## Errors

Runtime error `Texture does not exist` if `texture` is not a valid texture.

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
ball = CreateSphere(16) : PositionEntity ball, 0, 0, 3
EntityFX ball, 1
EntityTexture ball, env
RenderWorld
Flip
WaitKey
End
```
