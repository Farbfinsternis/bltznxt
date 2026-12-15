---
id: command.cameraclsmode
kind: command
title: CameraClsMode
symbol: CameraClsMode
category: commands/3d/cameras
summary: Sets whether a camera clears color and depth before drawing.
compat: original
see: [command.cameraclscolor, command.cameraviewport]
aliases: [clear, overlay, layers]
---

## Syntax

```blitz
CameraClsMode camera, cls_color, cls_zbuffer
```

## Parameters

| Parameter | Description |
|---|---|
| camera | A camera from `CreateCamera`. |
| cls_color | True fills the viewport with `CameraClsColor` first. Default True. |
| cls_zbuffer | True clears the depth buffer first, so the camera draws over everything before. Default True. |

## Returns

Nothing. With both False a second camera draws on top of the picture of the first, sorted by depth with it.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
CameraClsMode cam, False, True
While Not KeyHit(1)
    Color 0, 0, 120 : Rect 0, 0, 640, 480   ; 2D background, kept by the camera
    TurnEntity cube, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
