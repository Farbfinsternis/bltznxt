---
id: command.entityname
kind: command
title: EntityName
symbol: EntityName
category: commands/3d/entity-state
summary: Returns the name of an entity, from NameEntity or from the model file.
compat: original
see: [command.nameentity, command.findchild, command.entityclass]
aliases: [name, label, node name, bone name]
---

## Syntax

```blitz
name$ = EntityName$(entity)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |

## Returns

The name, or an empty string if the entity has none. Loaded models name their parts and bones after the nodes in the file; `NameEntity` sets a name of your own.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
player = CreateCube()
NameEntity player, "Player"
Text 10, 10, "Name: " + EntityName(player)
Text 10, 30, "Camera: [" + EntityName(cam) + "]"
Flip
WaitKey
End
```
