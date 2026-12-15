---
id: command.cameraprojmode
kind: command
title: CameraProjMode
symbol: CameraProjMode
category: commands/3d/cameras
summary: Sets whether a camera draws with perspective, without, or not at all.
compat: original
see: [command.camerazoom, command.createcamera]
aliases: [orthographic, isometric, parallel projection, disable camera]
---

## Syntax

```blitz
CameraProjMode camera, mode
```

## Parameters

| Parameter | Description |
|---|---|
| camera | A camera from `CreateCamera`. |
| mode | 0 = off: the camera draws nothing and does not clear; 1 = perspective (default); 2 = orthographic: no perspective, distant things are as large as near ones. |

## Returns

Nothing. In mode 2 the visible area is `2 * near / zoom` units wide, so use a small `CameraZoom` to see more.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
CameraProjMode cam, 2
CameraZoom cam, 0.2
While Not KeyHit(1)
    TurnEntity cube, 1, 1, 0
    RenderWorld
    Flip
Wend
End
```
