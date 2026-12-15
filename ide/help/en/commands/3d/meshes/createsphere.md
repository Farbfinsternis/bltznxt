---
id: command.createsphere
kind: command
title: CreateSphere
symbol: CreateSphere
category: commands/3d/meshes
summary: Creates a sphere mesh.
compat: original
see: [command.createcube, command.createcylinder, command.createcone]
aliases: [ball, globe, planet]
---

## Syntax

```blitz
mesh = CreateSphere([segments][, parent])
```

## Parameters

| Parameter | Description |
|---|---|
| segments | Optional. Detail: from 2 to 100, default 8. 8 gives 224 triangles, 16 a smooth sphere with 960. |
| parent | Optional. Parent entity; default 0, none. |

## Returns

The new mesh: a sphere with radius 1 around 0, 0, 0, with one surface. The texture wraps around it once.

## Errors

Runtime error `Parent entity does not exist` if `parent` is not 0 and not valid. Runtime error `Illegal number of segments` outside 2 to 100.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
low = CreateSphere(4) : PositionEntity low, -1.5, 0, 5
high = CreateSphere(32) : PositionEntity high, 1.5, 0, 5
RenderWorld
Flip
WaitKey
End
```
