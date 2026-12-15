---
id: command.camerarange
kind: command
title: CameraRange
symbol: CameraRange
category: commands/3d/cameras
summary: Sets the nearest and farthest distance a camera draws.
compat: original
see: [command.createcamera, command.camerafogrange]
aliases: [clip planes, near, far, view distance]
---

## Syntax

```blitz
CameraRange camera, near#, far#
```

## Parameters

| Parameter | Description |
|---|---|
| camera | A camera from `CreateCamera`. |
| near# | Distance of the near plane. Default 1. |
| far# | Distance of the far plane. Default 1000. |

## Returns

Nothing. Anything nearer than `near#` or farther than `far#` is cut off. A small near value lets the camera get close to walls; keep far divided by near below about 100000, or distant surfaces flicker.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
CameraRange cam, 0.1, 50
While Not KeyHit(1)
    MoveEntity cam, 0, 0, -0.05
    RenderWorld
    Flip
Wend
End
```
