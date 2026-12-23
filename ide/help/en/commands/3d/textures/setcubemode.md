---
id: command.setcubemode
kind: command
title: SetCubeMode
symbol: SetCubeMode
category: commands/3d/textures
summary: Sets how a cube map texture is mapped.
compat: original
see: [command.createtexture, command.setcubeface]
aliases: [cube map, environment map, reflection]
---

## Syntax

```blitz
SetCubeMode texture, mode
```

## Parameters

| Parameter | Description |
|---|---|
| texture | A texture created with flag 128. |
| mode | What the cube map is read with: 1 = the reflected view direction (specular, default), 2 = the surface normal (diffuse), 3 = the direction from the camera to the surface (refraction). Add 4 to use directions relative to the camera instead of the world. |

## Returns

Nothing.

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
CameraZoom cam, 2
ball = CreateSphere(16) : PositionEntity ball, 0, 0, 6
EntityFX ball, 1
EntityTexture ball, env
SetCubeMode env, 2
RenderWorld
Flip
WaitKey
End
```
