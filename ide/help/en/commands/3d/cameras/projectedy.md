---
id: command.projectedy
kind: command
title: ProjectedY
symbol: ProjectedY
category: commands/3d/cameras
summary: Returns the y result of the last CameraProject.
compat: original
see: [command.cameraproject]
aliases: [screen position]
---

## Syntax

```blitz
value# = ProjectedY()
```

## Returns

The y coordinate in pixels, from the top edge of the camera viewport.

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
