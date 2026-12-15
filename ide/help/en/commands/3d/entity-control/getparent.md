---
id: command.getparent
kind: command
title: GetParent
symbol: GetParent
category: commands/3d/entity-control
summary: Returns the parent of an entity.
compat: original
see: [command.entityparent, command.getchild, command.countchildren]
aliases: [parent, hierarchy]
---

## Syntax

```blitz
parent = GetParent(entity)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |

## Returns

The parent, or 0 if the entity has none.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
body = CreatePivot() : NameEntity body, "Body"
arm = CreateCube(body)
RenderWorld
Text 10, 10, "Parent of the arm: " + EntityName(GetParent(arm))
Text 10, 30, "Parent of the body: " + GetParent(body)
Flip
WaitKey
End
```
