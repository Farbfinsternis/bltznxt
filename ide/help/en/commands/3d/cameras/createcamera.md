---
id: command.createcamera
kind: command
title: CreateCamera
symbol: CreateCamera
category: commands/3d/cameras
summary: Creates a camera, the eye that RenderWorld draws the scene from.
compat: original
see: [command.camerarange, command.cameraviewport, command.camerazoom, command.renderworld]
aliases: [new camera, view, eye]
---

## Syntax

```blitz
camera = CreateCamera([parent])
```

## Parameters

| Parameter | Description |
|---|---|
| parent | Optional. An entity the camera is attached to; it then moves with it. Default 0, none. |

## Returns

The camera, an entity at 0, 0, 0 that looks along the positive z axis. Its viewport is the current `Viewport` of the drawing buffer, usually the whole picture. Several cameras are drawn one after the other by `RenderWorld`; move and turn it with the entity commands.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
While Not KeyHit(1)
    If KeyDown(200) Then MoveEntity cam, 0, 0, 0.1
    If KeyDown(208) Then MoveEntity cam, 0, 0, -0.1
    RenderWorld
    Flip
Wend
End
```
