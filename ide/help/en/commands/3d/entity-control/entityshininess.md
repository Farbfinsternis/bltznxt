---
id: command.entityshininess
kind: command
title: EntityShininess
symbol: EntityShininess
category: commands/3d/entity-control
summary: Sets how glossy a model looks.
compat: original
see: [command.brushshininess, command.entitycolor, command.createlight]
aliases: [specular, gloss, shine, highlight]
---

## Syntax

```blitz
EntityShininess entity, shininess#
```

## Parameters

| Parameter | Description |
|---|---|
| entity | A model: a mesh, sprite, MD2 model, plane or terrain. |
| shininess# | From 0, matt (default), to 1, a small bright highlight. |

## Returns

Nothing. The highlight is white and appears where a light is reflected toward the camera.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity, and `Entity is not a model` if it is a pivot, camera, light or listener; models are meshes, sprites, MD2 models, planes and terrains.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
ball = CreateSphere(32) : PositionEntity ball, 0, 0, 4 : EntityColor ball, 200, 0, 0
EntityShininess ball, 1
While Not KeyHit(1)
    TurnEntity light, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
