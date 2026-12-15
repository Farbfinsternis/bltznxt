---
id: command.tformpoint
kind: command
title: TFormPoint
symbol: TFormPoint
category: commands/3d/entity-state
summary: Converts a point from the space of one entity into the space of another, or into the world.
compat: original
see: [command.tformedx, command.tformvector, command.tformnormal]
aliases: [transform point, local to world, world to local, convert coordinates]
---

## Syntax

```blitz
TFormPoint x#, y#, z#, source_entity, dest_entity
```

## Parameters

| Parameter | Description |
|---|---|
| x#, y#, z# | The point in the space of `source_entity`. |
| source_entity | The entity whose coordinates the point is given in, or 0 for world coordinates. |
| dest_entity | The entity whose coordinates are wanted, or 0 for world coordinates. |

## Returns

Nothing. Read the result with [TFormedX](help:command.tformedx), `TFormedY` and `TFormedZ`. Position, rotation and scale of both entities count. Example: `TFormPoint 0, 0, 2, player, 0` gives the world position two units in front of the player.

## Errors

Runtime error `Entity does not exist` if a non-zero entity is not valid.

## Example

The sphere floats one unit to the left of the turning cube's nose.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube()
PositionEntity cube, 0, 0, 8
ball = CreateSphere(8)
ScaleEntity ball, 0.3, 0.3, 0.3
While Not KeyHit(1)
    TurnEntity cube, 0, 1, 0
    TFormPoint -1, 0, 2, cube, 0
    PositionEntity ball, TFormedX(), TFormedY(), TFormedZ()
    RenderWorld
    Flip
Wend
End
```
