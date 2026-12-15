---
id: command.cameraclscolor
kind: command
title: CameraClsColor
symbol: CameraClsColor
category: commands/3d/cameras
summary: Sets the background color of a camera.
compat: original
see: [command.cameraclsmode, command.camerafogcolor]
aliases: [background color, sky color]
---

## Syntax

```blitz
CameraClsColor camera, red#, green#, blue#
```

## Parameters

| Parameter | Description |
|---|---|
| camera | A camera from `CreateCamera`. |
| red#, green#, blue# | The color, 0 to 255 each. Default 0, 0, 0. |

## Returns

Nothing. The viewport is filled with it before the camera draws, if `CameraClsMode` allows it.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
CameraClsColor cam, 100, 150, 255
While Not KeyHit(1)
    TurnEntity cube, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
