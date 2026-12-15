---
id: command.camerazoom
kind: command
title: CameraZoom
symbol: CameraZoom
category: commands/3d/cameras
summary: Sets the zoom of a camera.
compat: original
see: [command.createcamera, command.cameraprojmode]
aliases: [field of view, fov, sniper scope]
---

## Syntax

```blitz
CameraZoom camera, zoom#
```

## Parameters

| Parameter | Description |
|---|---|
| camera | A camera from `CreateCamera`. |
| zoom# | 1 shows 90 degrees across the viewport; 2 magnifies twice (about 53 degrees); less than 1 shows more. Default 1. |

## Returns

Nothing. For a field of view of `fov` degrees across, use `CameraZoom camera, 1 / Tan(fov / 2)`.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
zoom# = 1
While Not KeyHit(1)
    If MouseDown(2) Then zoom = 4 Else zoom = 1
    CameraZoom cam, zoom
    RenderWorld
    Flip
Wend
End
```
