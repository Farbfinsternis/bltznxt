---
id: command.setcubemode
kind: command
title: SetCubeMode
symbol: SetCubeMode
category: commands/3d/textures
summary: Sets how a cube map texture is mapped.
compat: changed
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
| mode | 1 = specular reflection (default), 2 = diffuse, 3 = refraction. |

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
SetCubeMode env, 1
RenderWorld
Flip
WaitKey
End
```
