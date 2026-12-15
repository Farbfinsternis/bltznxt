---
id: command.cameraviewport
kind: command
title: CameraViewport
symbol: CameraViewport
category: commands/3d/cameras
summary: Sets the rectangle of the picture a camera draws into.
compat: original
see: [command.createcamera, command.cameraclsmode]
aliases: [split screen, picture in picture, rear view mirror]
---

## Syntax

```blitz
CameraViewport camera, x, y, width, height
```

## Parameters

| Parameter | Description |
|---|---|
| camera | A camera from `CreateCamera`. |
| x, y | Top left corner in pixels. |
| width, height | Size in pixels; 0 draws nothing. |

## Returns

Nothing. The picture is not distorted: the zoom applies to the width, so the height shows more or less depending on the shape.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
left = CreateCamera() : CameraViewport left, 0, 0, 320, 480
right = CreateCamera() : CameraViewport right, 320, 0, 320, 480
PositionEntity right, 2, 0, 0
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
While Not KeyHit(1)
    TurnEntity cube, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
