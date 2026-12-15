---
id: command.entitycolor
kind: command
title: EntityColor
symbol: EntityColor
category: commands/3d/entity-control
summary: Sets the color of a model.
compat: original
see: [command.entityalpha, command.brushcolor, command.vertexcolor, command.entityshininess]
aliases: [colour, tint, paint]
---

## Syntax

```blitz
EntityColor entity, red#, green#, blue#
```

## Parameters

| Parameter | Description |
|---|---|
| entity | A model: a mesh, sprite, MD2 model, plane or terrain. |
| red#, green#, blue# | The color, 0 to 255 each. Default 255, 255, 255, white. |

## Returns

Nothing. The color is multiplied with the lighting and the texture, so a textured model is tinted. It overrides the color of the surfaces.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity, and `Entity is not a model` if it is a pivot, camera, light or listener; models are meshes, sprites, MD2 models, planes and terrains.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
While Not KeyHit(1)
    If KeyHit(57) Then EntityColor cube, Rand(255), Rand(255), Rand(255)
    TurnEntity cube, 0, 1, 0
    RenderWorld
    Text 10, 10, "Space: new color"
    Flip
Wend
End
```
