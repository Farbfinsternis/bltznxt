---
id: command.cameraproject
kind: command
title: CameraProject
symbol: CameraProject
category: commands/3d/cameras
summary: Calculates where a point in the world appears in the viewport of a camera.
compat: original
see: [command.projectedx, command.projectedy, command.entityinview]
aliases: [world to screen, label, hud marker]
---

## Syntax

```blitz
CameraProject camera, x#, y#, z#
```

## Parameters

| Parameter | Description |
|---|---|
| camera | A camera from `CreateCamera`. |
| x#, y#, z# | The point in world coordinates. |

## Returns

Nothing; read the result with [ProjectedX](help:command.projectedx), `ProjectedY` and `ProjectedZ`. The coordinates count from the top left corner of the camera viewport. A point behind the camera or beyond its far range gives 0, 0, 0.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
While Not KeyHit(1)
    TurnEntity cube, 0, 1, 0
    RenderWorld
    CameraProject cam, EntityX(cube), EntityY(cube) + 1, EntityZ(cube)
    Text ProjectedX(), ProjectedY(), "Cube", True, True
    Flip
Wend
End
```
