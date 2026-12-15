---
id: command.entitydistance
kind: command
title: EntityDistance
symbol: EntityDistance
category: commands/3d/entity-state
summary: Returns the distance between two entities in world units.
compat: original
see: [command.entityx, command.deltayaw, command.entityvisible]
aliases: [distance, range, how far]
---

## Syntax

```blitz
distance# = EntityDistance(source_entity, destination_entity)
```

## Parameters

| Parameter | Description |
|---|---|
| source_entity, destination_entity | Any two entities. The order does not matter. |

## Returns

The straight distance between the world positions of the two entities. Their size, scale and mesh do not count, only their origins.

## Errors

Runtime error `Entity does not exist` if one of the two is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube()
PositionEntity cube, 0, 0, 10
While Not KeyHit(1)
    If KeyDown(200) Then MoveEntity cam, 0, 0, 0.1
    If KeyDown(208) Then MoveEntity cam, 0, 0, -0.1
    RenderWorld
    Text 10, 10, "Distance: " + EntityDistance(cam, cube)
    If EntityDistance(cam, cube) < 3 Then Text 10, 30, "Close!"
    Flip
Wend
End
```
