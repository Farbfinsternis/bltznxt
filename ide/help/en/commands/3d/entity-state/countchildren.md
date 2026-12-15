---
id: command.countchildren
kind: command
title: CountChildren
symbol: CountChildren
category: commands/3d/entity-state
summary: Returns the number of direct children of an entity.
compat: original
see: [command.getchild, command.findchild, command.entityparent]
aliases: [children, hierarchy, number of children]
---

## Syntax

```blitz
count = CountChildren(entity)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |

## Returns

How many entities have `entity` as their parent. Only direct children count, not their children in turn. Read them one by one with [GetChild](help:command.getchild).

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
car = CreateCube()
For i = 1 To 4
    wheel = CreateCylinder(12, True, car)
Next
lamp = CreateSphere(8, wheel)
Text 10, 10, "Children of the car: " + CountChildren(car)
Text 10, 30, "Children of the last wheel: " + CountChildren(wheel)
Flip
WaitKey
End
```
