---
id: command.entitypick
kind: command
title: EntityPick
symbol: EntityPick
category: commands/3d/entity-state
summary: Finds the first pickable entity in front of an entity, along its z axis.
compat: original
see: [command.linepick, command.camerapick, command.entitypickmode, command.pickedentity]
aliases: [look at, line of sight, aim, crosshair]
---

## Syntax

```blitz
entity = EntityPick(entity, range#)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | The entity to look from: the line starts at its world position and runs along its z axis, the direction `MoveEntity e, 0, 0, 1` moves it. |
| range# | Length of the line in units, multiplied by the scale of the z axis. |

## Returns

The nearest hit entity, or 0, as with `LinePick`; the details of the hit are in the `Picked` commands. The entity itself takes part if it is pickable, so give the entity you look from no pick mode.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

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
    If EntityPick(cam, 20) Then Text 10, 10, "Aiming at the wall" Else Text 10, 10, "Aiming at nothing"
    Flip
Wend
End
```
