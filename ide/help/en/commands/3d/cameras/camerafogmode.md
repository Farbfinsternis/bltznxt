---
id: command.camerafogmode
kind: command
title: CameraFogMode
symbol: CameraFogMode
category: commands/3d/cameras
summary: Turns fog on or off for a camera.
compat: original
see: [command.camerafogrange, command.camerafogcolor, command.entityfx]
aliases: [fog, mist, haze, distance fade]
---

## Syntax

```blitz
CameraFogMode camera, mode
```

## Parameters

| Parameter | Description |
|---|---|
| camera | A camera from `CreateCamera`. |
| mode | 0 = no fog (default), 1 = linear fog between the distances of `CameraFogRange`. |

## Returns

Nothing. Surfaces fade into the fog color with their distance along the view direction. An entity with `EntityFX 8` ignores the fog.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
CameraFogMode cam, 1
CameraFogRange cam, 2, 15
CameraFogColor cam, 128, 128, 128
CameraClsColor cam, 128, 128, 128
While Not KeyHit(1)
    MoveEntity cube, 0, 0, 0.02
    RenderWorld
    Flip
Wend
End
```
