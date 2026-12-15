---
id: command.entityorder
kind: command
title: EntityOrder
symbol: EntityOrder
category: commands/3d/entity-control
summary: Draws a model before or after all others, ignoring the depth buffer.
compat: original
see: [command.entityalpha, command.cameraclsmode]
aliases: [draw order, z order, always on top, skybox, hud]
---

## Syntax

```blitz
EntityOrder entity, order
```

## Parameters

| Parameter | Description |
|---|---|
| entity | A model or a camera. A camera with an order is drawn before or after the other cameras. |
| order | 0 = normal drawing with the depth buffer (default). Greater than 0: drawn first, behind everything, for a sky box. Less than 0: drawn last, on top of everything, for a cockpit or a 3D cursor. Among several, a greater order is drawn earlier. |

## Returns

Nothing. An entity with an order other than 0 neither tests nor writes the depth buffer, so its own faces can overlap wrongly; it works best for convex shapes or flat ones.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity. Runtime error `Entity is not a model or camera` for a pivot, light or listener.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
sky = CreateSphere(16) : ScaleEntity sky, 50, 50, 50 : FlipMesh sky
EntityColor sky, 80, 140, 255 : EntityFX sky, 1 : EntityOrder sky, 1
marker = CreateCube() : PositionEntity marker, 0, 0, 6 : ScaleEntity marker, 0.3, 0.3, 0.3
EntityColor marker, 255, 255, 0 : EntityOrder marker, -1
wall = CreateCube() : PositionEntity wall, 0, 0, 4
While Not KeyHit(1)
    TurnEntity wall, 0, 1, 0
    RenderWorld
    Text 10, 10, "The yellow marker stays in front of the wall"
    Flip
Wend
End
```
