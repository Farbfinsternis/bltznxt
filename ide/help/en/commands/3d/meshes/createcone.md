---
id: command.createcone
kind: command
title: CreateCone
symbol: CreateCone
category: commands/3d/meshes
summary: Creates a cone mesh.
compat: original
see: [command.createcylinder, command.createcube, command.createsphere]
aliases: [pyramid, spike, arrow head]
---

## Syntax

```blitz
mesh = CreateCone([segments][, solid][, parent])
```

## Parameters

| Parameter | Description |
|---|---|
| segments | Optional. Number of sides, from 3 to 100. Default 8; 4 gives a pyramid. |
| solid | Optional. True (default) closes the base. |
| parent | Optional. Parent entity; default 0, none. |

## Returns

The new mesh: base radius 1 at y = -1, tip at y = 1.

## Errors

Runtime error `Parent entity does not exist` if `parent` is not 0 and not valid. Runtime error `Illegal number of segments` outside 3 to 100.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cone = CreateCone(4) : PositionEntity cone, 0, 0, 5
While Not KeyHit(1)
    TurnEntity cone, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
