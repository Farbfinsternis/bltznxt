---
id: command.findchild
kind: command
title: FindChild
symbol: FindChild
category: commands/3d/entity-state
summary: Searches the children of an entity, at any depth, for one with a given name.
compat: original
see: [command.entityname, command.nameentity, command.getchild, command.loadanimmesh]
aliases: [find bone, find joint, find node, child by name]
---

## Syntax

```blitz
child = FindChild(entity, name$)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | The entity whose children are searched. |
| name$ | The name to find. Upper and lower case must match. |

## Returns

The first entity below `entity` with this name, or 0. The search goes depth first: a child and its own children are searched before the next child. `entity` itself is not compared. Typical use is finding a bone of a model from `LoadAnimMesh` to attach a weapon to it.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
body = CreatePivot()
arm = CreatePivot(body)
hand = CreateCube(arm)
NameEntity hand, "Hand"
Text 10, 10, "Hand found: " + (FindChild(body, "Hand") = hand)
Text 10, 30, "hand found: " + (FindChild(body, "hand") = hand)
Flip
WaitKey
End
```
