---
id: command.getmatelement
kind: command
title: GetMatElement
symbol: GetMatElement
category: commands/3d/entity-state
summary: Returns one number of the world matrix of an entity: an axis direction or its position.
compat: original
see: [command.tformvector, command.entityx, command.entitypitch]
aliases: [matrix, axis, orientation vector]
---

## Syntax

```blitz
value# = GetMatElement(entity, row, column)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| row | 0 = the x axis of the entity, 1 = its y axis, 2 = its z axis, 3 = its position. All in world coordinates. |
| column | 0, 1 or 2: the x, y or z part of that row. |

## Returns

The value. Rows 0 to 2 are the directions the entity's own axes point to in the world, including the scale of the entity and its parents: row 2 is the direction it faces. Row 3 is the world position, the same as `EntityX(entity, True)` and so on. A column outside 0 to 2 returns 0.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cone = CreateCone()
PositionEntity cone, 0, 0, 6
While Not KeyHit(1)
    TurnEntity cone, 0, 1, 0.5
    RenderWorld
    Text 10, 10, "Facing: " + GetMatElement(cone, 2, 0) + ", " + GetMatElement(cone, 2, 1) + ", " + GetMatElement(cone, 2, 2)
    Flip
Wend
End
```
