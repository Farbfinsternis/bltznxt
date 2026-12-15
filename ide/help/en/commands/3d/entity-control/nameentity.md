---
id: command.nameentity
kind: command
title: NameEntity
symbol: NameEntity
category: commands/3d/entity-control
summary: Gives an entity a name.
compat: original
see: [command.entityname, command.findchild]
aliases: [name, label, tag]
---

## Syntax

```blitz
NameEntity entity, name$
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| name$ | The name; case matters for `FindChild`. |

## Returns

Nothing. Loaded models already carry the names stored in the file; `FindChild` finds children by them.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
NameEntity cube, "Crate"
RenderWorld
Text 10, 10, EntityName(cube)
Flip
WaitKey
End
```
