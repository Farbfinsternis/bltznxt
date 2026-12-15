---
id: command.entityclass
kind: command
title: EntityClass
symbol: EntityClass
category: commands/3d/entity-state
summary: Returns what kind of entity a handle is, for example Mesh, Camera or Pivot.
compat: original
see: [command.entityname, command.getchild, command.loadanimmesh]
aliases: [entity type, kind, class name]
---

## Syntax

```blitz
class$ = EntityClass$(entity)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |

## Returns

One of `Mesh`, `Pivot`, `Camera`, `Light`, `Sprite`, `Mirror`, `MD2`, `Plane`, `Terrain` and `Listener`. Useful when walking through the children of a loaded model, where bones are pivots and the visible parts are meshes.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
Text 10, 10, EntityClass(cam)
Text 10, 30, EntityClass(CreateCube())
Text 10, 50, EntityClass(CreatePivot())
Text 10, 70, EntityClass(CreateLight())
Flip
WaitKey
End
```
