---
id: command.entityalpha
kind: command
title: EntityAlpha
symbol: EntityAlpha
category: commands/3d/entity-control
summary: Sets how opaque a model is.
compat: original
see: [command.entityblend, command.entityautofade, command.brushalpha, command.hideentity]
aliases: [transparency, opacity, fade, ghost]
---

## Syntax

```blitz
EntityAlpha entity, alpha#
```

## Parameters

| Parameter | Description |
|---|---|
| entity | A model: a mesh, sprite, MD2 model, plane or terrain. |
| alpha# | From 0, invisible, to 1, opaque (default). Values outside are clamped. |

## Returns

Nothing. Below 1 the model is drawn blended after the opaque ones. At 0 it is not drawn at all, but unlike `HideEntity` it still collides and can be picked.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity, and `Entity is not a model` if it is a pivot, camera, light or listener; models are meshes, sprites, MD2 models, planes and terrains.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
back = CreateSphere() : PositionEntity back, 0, 0, 8 : EntityColor back, 255, 0, 0
a# = 1
While Not KeyHit(1)
    If KeyDown(200) Then a = a + 0.01
    If KeyDown(208) Then a = a - 0.01
    If a < 0 Then a = 0
    If a > 1 Then a = 1
    EntityAlpha cube, a
    TurnEntity cube, 0, 1, 0
    RenderWorld
    Text 10, 10, "Alpha " + a + " (Up/Down)"
    Flip
Wend
End
```
