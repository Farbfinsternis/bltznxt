---
id: command.getchild
kind: command
title: GetChild
symbol: GetChild
category: commands/3d/entity-state
summary: Returns a direct child of an entity by its number.
compat: original
see: [command.countchildren, command.findchild, command.getparent]
aliases: [child, hierarchy, walk tree]
---

## Syntax

```blitz
child = GetChild(entity, index)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| index | The number of the child, from 1 to `CountChildren(entity)`. |

## Returns

The child, or 0 if `index` is outside that range. The children are numbered in the order they were attached; `EntityParent` puts a newly attached child at the end.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

Walks through the whole tree of an entity.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
Global row = 10
cam = CreateCamera()
body = CreatePivot() : NameEntity body, "Body"
arm = CreateCube(body) : NameEntity arm, "Arm"
hand = CreateSphere(8, arm) : NameEntity hand, "Hand"
head = CreateSphere(8, body) : NameEntity head, "Head"
ShowTree(body, 0)
Flip
WaitKey
End

Function ShowTree(e, depth)
    Text 10 + depth * 20, row, EntityName(e) + " (" + EntityClass(e) + ")"
    row = row + 20
    For i = 1 To CountChildren(e)
        ShowTree(GetChild(e, i), depth + 1)
    Next
End Function
```
