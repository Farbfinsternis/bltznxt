---
id: command.createcylinder
kind: command
title: CreateCylinder
symbol: CreateCylinder
category: commands/3d/meshes
summary: Creates a cylinder mesh.
compat: original
see: [command.createcone, command.createcube, command.createsphere]
aliases: [tube, pipe, column, pillar]
---

## Syntax

```blitz
mesh = CreateCylinder([segments][, solid][, parent])
```

## Parameters

| Parameter | Description |
|---|---|
| segments | Optional. Number of sides, from 3 to 100. Default 8. |
| solid | Optional. True (default) closes the ends; False leaves an open tube. |
| parent | Optional. Parent entity; default 0, none. |

## Returns

The new mesh: radius 1, from -1 to 1 along the y axis.

## Errors

Runtime error `Parent entity does not exist` if `parent` is not 0 and not valid. Runtime error `Illegal number of segments` outside 3 to 100.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
pillar = CreateCylinder(16) : PositionEntity pillar, 0, 0, 5
While Not KeyHit(1)
    TurnEntity pillar, 1, 0, 0
    RenderWorld
    Flip
Wend
End
```
