---
id: command.entityvisible
kind: command
title: EntityVisible
symbol: EntityVisible
category: commands/3d/entity-state
summary: Returns 1 if nothing blocks the straight line between two entities.
compat: original
see: [command.entitypickmode, command.entityinview, command.linepick]
aliases: [line of sight, can see, los, obstacle]
---

## Syntax

```blitz
visible = EntityVisible(src_entity, dest_entity)
```

## Parameters

| Parameter | Description |
|---|---|
| src_entity | The entity to look from. |
| dest_entity | The entity to look at. |

## Returns

1 if no obstacle lies on the line between the two positions, otherwise 0. Obstacles are entities with an `EntityPickMode` whose obscurer flag is set (the default); the two entities themselves and hidden entities do not count. Whether the target is inside the view of a camera is not checked: use `EntityInView` for that.

## Errors

Runtime error `Entity does not exist` if one of the entities is not valid.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
PositionEntity cam, 0, 5, -10 : PointEntity cam, CreatePivot()
wall = CreateCube() : ScaleEntity wall, 0.2, 2, 2
EntityPickMode wall, 2
enemy = CreateSphere() : EntityColor enemy, 255, 0, 0
t# = 0
While Not KeyHit(1)
    t = t + 1
    PositionEntity enemy, Sin(t) * 5, 0, 4
    RenderWorld
    If EntityVisible(cam, enemy) Then Text 10, 10, "I see you" Else Text 10, 10, "Hidden behind the wall"
    Flip
Wend
End
```
