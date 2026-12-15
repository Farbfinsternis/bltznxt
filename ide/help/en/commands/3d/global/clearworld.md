---
id: command.clearworld
kind: command
title: ClearWorld
symbol: ClearWorld
category: commands/3d/global
summary: Frees all entities, brushes and textures.
compat: original
see: [command.freeentity, command.graphics3d]
aliases: [reset scene, delete all, new level]
---

## Syntax

```blitz
ClearWorld [entities][, brushes][, textures]
```

## Parameters

| Parameter | Description |
|---|---|
| entities | Optional. True frees all entities: meshes, cameras, lights, pivots and so on. Default True. |
| brushes | Optional. True frees all brushes. Default True. |
| textures | Optional. True frees all textures. Default True. |

## Returns

Nothing. Entities that stay keep their look even if their brushes and textures were freed. Useful between levels.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
ClearWorld True, False, False   ; entities only
cam = CreateCamera()
RenderWorld : Flip
WaitKey
End
```
