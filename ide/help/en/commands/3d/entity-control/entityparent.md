---
id: command.entityparent
kind: command
title: EntityParent
symbol: EntityParent
category: commands/3d/entity-control
summary: Attaches an entity to a new parent, or detaches it.
compat: original
see: [command.getparent, command.countchildren, command.getchild, command.createpivot]
aliases: [attach, detach, hierarchy, child, link]
---

## Syntax

```blitz
EntityParent entity, parent[, global]
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| parent | The new parent, or 0 to detach it. |
| global | Optional. True (default): the entity stays where it is in the world; its local position, rotation and scale are recalculated. False: it keeps its local values and so jumps to the same place relative to the new parent. |

## Returns

Nothing. A child moves, turns and scales with its parent; hiding or freeing the parent hides or frees it too. The entity is added at the end of the children of the new parent.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity. Runtime error `Parent entity does not exist` if `parent` is not 0 and not valid, and `Entity cannot be parented to itself!` if `parent` is the entity itself or one of its children, grandchildren and so on.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
PositionEntity cam, 0, 3, -6 : PointEntity cam, CreatePivot()
planet = CreateSphere() : moon = CreateSphere(8)
ScaleEntity moon, 0.3, 0.3, 0.3 : PositionEntity moon, 2.5, 0, 0
EntityParent moon, planet
While Not KeyHit(1)
    TurnEntity planet, 0, 1, 0
    If KeyHit(57) Then EntityParent moon, 0   ; let it go
    RenderWorld
    Text 10, 10, "Space: detach the moon"
    Flip
Wend
End
```
