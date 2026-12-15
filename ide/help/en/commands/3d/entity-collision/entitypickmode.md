---
id: command.entitypickmode
kind: command
title: EntityPickMode
symbol: EntityPickMode
category: commands/3d/entity-collision
summary: Makes an entity pickable and sets the shape picks test against.
compat: original
see: [command.camerapick, command.linepick, command.entitypick, command.entityvisible, command.entityradius, command.entitybox]
aliases: [pickable, mouse select, obscurer, ray target]
---

## Syntax

```blitz
EntityPickMode entity, pick_geometry[, obscurer]
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| pick_geometry | 0 = not pickable (default), 1 = sphere with the radius of `EntityRadius`, 2 = the triangles of a mesh, plane or terrain, 3 = the box of `EntityBox`. |
| obscurer | Optional. True (default): the entity blocks the line of `EntityVisible`. False: it can be picked but does not block the view. |

## Returns

Nothing. Mode 2 is exact but slower on large meshes; mode 2 on a pivot or other entity without triangles is never hit. Hidden entities are never picked.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
EntityPickMode cube, 2
While Not KeyHit(1)
    If MouseHit(1)
        If CameraPick(cam, MouseX(), MouseY()) Then EntityColor PickedEntity(), Rand(255), Rand(255), Rand(255)
    EndIf
    TurnEntity cube, 0.5, 1, 0
    RenderWorld
    Flip
Wend
End
```
