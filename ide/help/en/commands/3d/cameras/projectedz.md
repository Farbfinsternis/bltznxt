---
id: command.projectedz
kind: command
title: ProjectedZ
symbol: ProjectedZ
category: commands/3d/cameras
summary: Returns the z result of the last CameraProject.
compat: original
see: [command.cameraproject]
aliases: [screen position]
---

## Syntax

```blitz
value# = ProjectedZ()
```

## Returns

The distance of the near plane of the camera (`CameraRange`), not the depth of the point; 0 if the point was not projected.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
CameraProject cam, 0, 0, 5
RenderWorld
Text 10, 10, ProjectedX() + ", " + ProjectedY() + ", " + ProjectedZ()
Flip
WaitKey
End
```
