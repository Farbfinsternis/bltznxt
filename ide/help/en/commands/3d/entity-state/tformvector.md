---
id: command.tformvector
kind: command
title: TFormVector
symbol: TFormVector
category: commands/3d/entity-state
summary: Converts a direction from the space of one entity into the space of another, or into the world.
compat: original
see: [command.tformedx, command.tformpoint, command.tformnormal]
aliases: [transform vector, direction, local direction, world direction]
---

## Syntax

```blitz
TFormVector x#, y#, z#, source_entity, dest_entity
```

## Parameters

| Parameter | Description |
|---|---|
| x#, y#, z# | The direction in the space of `source_entity`. |
| source_entity | The entity whose space the direction is given in, or 0 for the world. |
| dest_entity | The entity whose space is wanted, or 0 for the world. |

## Returns

Nothing. Read the result with [TFormedX](help:command.tformedx), `TFormedY` and `TFormedZ`. Unlike [TFormPoint](help:command.tformpoint) the positions of the entities do not count, only rotation and scale. `TFormVector 0, 0, 1, cam, 0` gives the direction the camera looks in, in world coordinates.

## Errors

Runtime error `Entity does not exist` if a non-zero entity is not valid.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
While Not KeyHit(1)
    TurnEntity cam, 0, 1, 0
    TFormVector 0, 0, 1, cam, 0
    RenderWorld
    Text 10, 10, "View direction: " + TFormedX() + ", " + TFormedY() + ", " + TFormedZ()
    Flip
Wend
End
```
