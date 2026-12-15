---
id: command.copyentity
kind: command
title: CopyEntity
symbol: CopyEntity
category: commands/3d/entity-control
summary: Creates a copy of an entity and its children.
compat: original
see: [command.copymesh, command.freeentity, command.loadmesh]
aliases: [clone, duplicate, instance]
---

## Syntax

```blitz
copy = CopyEntity(entity[, parent])
```

## Parameters

| Parameter | Description |
|---|---|
| entity | The entity to copy. |
| parent | Optional. Parent of the copy; default 0, none. |

## Returns

The new entity. Name, position, rotation, scale, color, texture, collision and pick settings are copied, and all children with it. A mesh copy shares the triangles with the original: changing the vertices of one changes all copies (use `CopyMesh` for independent geometry), but color and texture can be set per copy. The copy is always visible, even if the original was hidden. With a parent it keeps the local position of the original, relative to the new parent.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity. Runtime error `Parent entity does not exist` if `parent` is not 0 and not valid.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
PositionEntity cam, 0, 0, -12
tree = CreateCone() : HideEntity tree   ; template
For i = 1 To 20
    t = CopyEntity(tree)
    PositionEntity t, Rnd(-8, 8), Rnd(-5, 5), Rnd(0, 10)
    EntityColor t, 0, Rand(100, 255), 0
Next
While Not KeyHit(1)
    TurnEntity cam, 0, 0, 0.2
    RenderWorld
    Flip
Wend
End
```
