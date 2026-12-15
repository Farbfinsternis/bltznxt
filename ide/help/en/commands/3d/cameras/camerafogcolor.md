---
id: command.camerafogcolor
kind: command
title: CameraFogColor
symbol: CameraFogColor
category: commands/3d/cameras
summary: Sets the fog color of a camera.
compat: original
see: [command.camerafogmode, command.cameraclscolor]
aliases: [fog color]
---

## Syntax

```blitz
CameraFogColor camera, red#, green#, blue#
```

## Parameters

| Parameter | Description |
|---|---|
| camera | A camera from `CreateCamera`. |
| red#, green#, blue# | The color, 0 to 255 each. Default 0, 0, 0. |

## Returns

Nothing. Usually the same as `CameraClsColor`.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
CameraFogMode cam, 1
CameraFogRange cam, 1, 12
CameraFogColor cam, 200, 180, 150
CameraClsColor cam, 200, 180, 150
While Not KeyHit(1)
    MoveEntity cube, 0, 0, 0.02
    RenderWorld
    Flip
Wend
End
```
