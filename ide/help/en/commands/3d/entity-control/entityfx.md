---
id: command.entityfx
kind: command
title: EntityFX
symbol: EntityFX
category: commands/3d/entity-control
summary: Sets rendering effects such as full brightness and double-sided drawing on a model.
compat: original
see: [command.brushfx, command.entityblend, command.camerafogmode]
aliases: [fullbright, double sided, flat shading, no fog, vertex colors]
---

## Syntax

```blitz
EntityFX entity, fx
```

## Parameters

| Parameter | Description |
|---|---|
| entity | A model: a mesh, sprite, MD2 model, plane or terrain. |
| fx | Combine the flags with `Or`, 0 for none (default): 1 = full brightness, no lighting; 2 = use vertex colors; 4 = flat shading; 8 = ignore fog; 16 = draw back faces too; 32 = use vertex alpha. |

## Returns

Nothing. Each call replaces all flags. They combine with the flags of the surfaces, as with `BrushFX`.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity, and `Entity is not a model` if it is a pivot, camera, light or listener; models are meshes, sprites, MD2 models, planes and terrains.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
CameraFogMode cam, 1 : CameraFogRange cam, 1, 8
left = CreateCube() : PositionEntity left, -1.5, 0, 6
right = CreateCube() : PositionEntity right, 1.5, 0, 6
EntityFX right, 1 Or 8   ; full bright, no fog
While Not KeyHit(1)
    TurnEntity left, 0, 1, 0 : TurnEntity right, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
