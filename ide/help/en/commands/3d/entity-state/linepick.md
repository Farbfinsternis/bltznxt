---
id: command.linepick
kind: command
title: LinePick
symbol: LinePick
category: commands/3d/entity-state
summary: Finds the first pickable entity along a line in the world.
compat: original
see: [command.entitypick, command.camerapick, command.entitypickmode, command.pickedentity, command.pickedx]
aliases: [ray cast, raycast, line of fire, hitscan, trace]
---

## Syntax

```blitz
entity = LinePick(x#, y#, z#, dx#, dy#, dz#[, radius#])
```

## Parameters

| Parameter | Description |
|---|---|
| x#, y#, z# | Start of the line in world coordinates. |
| dx#, dy#, dz# | Direction and length: the line ends at `x + dx`, `y + dy`, `z + dz`. |
| radius# | Optional. Thickness of the line; with a radius the line is a moving sphere and finds entities it would touch. Default 0. |

## Returns

The nearest hit entity, or 0. Only entities with an `EntityPickMode` take part, and no hidden ones (`HideEntity`, also through a hidden parent). The point, normal, surface and triangle of the hit are in `PickedX`, `PickedNX`, `PickedSurface` and the other `Picked` commands; with a radius, `PickedX/Y/Z` is the centre of the sphere where it touches. After a miss, `PickedEntity` is 0 and `PickedTime` 1, but the other `Picked` values keep those of the previous hit.

## Errors

None.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
wall = CreateCube() : PositionEntity wall, 0, 0, 8 : ScaleEntity wall, 3, 3, 0.2
EntityPickMode wall, 2
While Not KeyHit(1)
    TurnEntity cam, 0, (KeyDown(203) - KeyDown(205)) * 1, 0
    RenderWorld
    If LinePick(EntityX(cam), EntityY(cam), EntityZ(cam), 0, 0, 20) = wall
        Text 10, 10, "Wall straight ahead at z " + PickedZ()
    EndIf
    Flip
Wend
End
```
