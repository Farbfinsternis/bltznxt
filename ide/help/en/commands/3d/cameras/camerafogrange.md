---
id: command.camerafogrange
kind: command
title: CameraFogRange
symbol: CameraFogRange
category: commands/3d/cameras
summary: Sets where the fog of a camera starts and where it is complete.
compat: original
see: [command.camerafogmode, command.camerarange]
aliases: [fog distance]
---

## Syntax

```blitz
CameraFogRange camera, near#, far#
```

## Parameters

| Parameter | Description |
|---|---|
| camera | A camera from `CreateCamera`. |
| near# | Distance where the fog starts. Default 1. |
| far# | Distance where surfaces have the full fog color. Default 1000. |

## Returns

Nothing. Set the camera range a little beyond `far#` and the background to the fog color, and distant objects disappear smoothly.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
CameraFogMode cam, 1
CameraFogRange cam, 1, 10
While Not KeyHit(1)
    MoveEntity cube, 0, 0, 0.02
    RenderWorld
    Flip
Wend
End
```
