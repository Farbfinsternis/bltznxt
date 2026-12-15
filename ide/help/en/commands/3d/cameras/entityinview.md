---
id: command.entityinview
kind: command
title: EntityInView
symbol: EntityInView
category: commands/3d/cameras
summary: Returns 1 if an entity is inside the view of a camera.
compat: original
see: [command.cameraproject, command.entityvisible]
aliases: [frustum, on screen, visible check]
---

## Syntax

```blitz
inview = EntityInView(entity, camera)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | The entity. |
| camera | A camera from `CreateCamera`. |

## Returns

1 if the box around a mesh, or the position of any other entity, is at least partly inside the cone the camera sees; otherwise 0. Other entities in front of it and `HideEntity` do not count: use `EntityVisible` to check for obstacles.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
While Not KeyHit(1)
    TurnEntity cam, 0, 1, 0
    RenderWorld
    If EntityInView(cube, cam) Then Text 10, 10, "Cube in view"
    Flip
Wend
End
```
