---
id: command.entityblend
kind: command
title: EntityBlend
symbol: EntityBlend
category: commands/3d/entity-control
summary: Sets how a model is mixed with what is behind it.
compat: original
see: [command.entityalpha, command.brushblend, command.textureblend]
aliases: [additive, multiply, glow, blend mode]
---

## Syntax

```blitz
EntityBlend entity, blend
```

## Parameters

| Parameter | Description |
|---|---|
| entity | A model: a mesh, sprite, MD2 model, plane or terrain. |
| blend | 1 = alpha, normal transparency (default); 2 = multiply, darkens the background; 3 = add, brightens it, good for fire, light and glow. |

## Returns

Nothing. With 2 and 3 the model is drawn after the opaque ones, like a transparent one.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity, and `Entity is not a model` if it is a pivot, camera, light or listener; models are meshes, sprites, MD2 models, planes and terrains.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
CameraClsColor cam, 40, 40, 80
back = CreateCube() : PositionEntity back, 0, 0, 8 : ScaleEntity back, 3, 3, 0.1
glow = CreateSphere() : PositionEntity glow, 0, 0, 5 : EntityColor glow, 255, 120, 0
EntityBlend glow, 3
mode = 3
While Not KeyHit(1)
    If KeyHit(57) Then mode = mode Mod 3 + 1 : EntityBlend glow, mode
    RenderWorld
    Text 10, 10, "Blend " + mode + " (Space)"
    Flip
Wend
End
```
