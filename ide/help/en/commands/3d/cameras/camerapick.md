---
id: command.camerapick
kind: command
title: CameraPick
symbol: CameraPick
category: commands/3d/cameras
summary: Finds the entity under a point of the camera viewport, for example under the mouse.
compat: original
see: [command.pickedentity, command.pickedx, command.entitypickmode, command.linepick]
aliases: [mouse pick, select object, click 3d]
---

## Syntax

```blitz
entity = CameraPick(camera, viewport_x#, viewport_y#)
```

## Parameters

| Parameter | Description |
|---|---|
| camera | A camera from `CreateCamera`. |
| viewport_x#, viewport_y# | The point in pixels, counted from the top left corner of the camera viewport. |

## Returns

The nearest entity on the line from the camera through the point up to the far range, or 0. Only entities with an `EntityPickMode` can be hit. The details of the hit are in [PickedX](help:command.pickedx), `PickedNX`, `PickedSurface` and the other `Picked` commands.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
EntityPickMode cube, 2
While Not KeyHit(1)
    If MouseHit(1)
        If CameraPick(cam, MouseX(), MouseY()) = cube Then EntityColor cube, Rand(255), Rand(255), Rand(255)
    EndIf
    RenderWorld
    Flip
Wend
End
```
