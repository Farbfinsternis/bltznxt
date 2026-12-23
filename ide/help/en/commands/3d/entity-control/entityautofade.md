---
id: command.entityautofade
kind: command
title: EntityAutoFade
symbol: EntityAutoFade
category: commands/3d/entity-control
summary: Fades a model out with its distance from the camera.
compat: original
see: [command.entityalpha, command.camerarange, command.camerafogrange]
aliases: [distance fade, lod, draw distance]
---

## Syntax

```blitz
EntityAutoFade entity, near#, far#
```

## Parameters

| Parameter | Description |
|---|---|
| entity | A model: a mesh, sprite, MD2 model, plane or terrain. |
| near# | Up to this distance the model is fully opaque. |
| far# | From this distance on it is invisible. Between the two it fades evenly. |

## Returns

Nothing. The distance is measured from the camera to the position of the entity, not to its nearest point. The fade multiplies with `EntityAlpha`. There is no way to turn it off again: 0, 0 makes the model invisible. To show it at every distance, use large values such as 100000, 200000.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity, and `Entity is not a model` if it is a pivot, camera, light or listener; models are meshes, sprites, MD2 models, planes and terrains.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
EntityAutoFade cube, 5, 15
While Not KeyHit(1)
    MoveEntity cube, 0, 0, (KeyDown(200) - KeyDown(208)) * 0.1
    TurnEntity cube, 0, 1, 0
    RenderWorld
    Text 10, 10, "Distance " + EntityDistance(cam, cube) + " (Up/Down)"
    Flip
Wend
End
```
