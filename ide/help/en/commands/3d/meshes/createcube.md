---
id: command.createcube
kind: command
title: CreateCube
symbol: CreateCube
category: commands/3d/meshes
summary: Creates a cube mesh.
compat: original
see: [command.createsphere, command.createcylinder, command.createcone, command.scaleentity]
aliases: [box, block, crate]
---

## Syntax

```blitz
mesh = CreateCube([parent])
```

## Parameters

| Parameter | Description |
|---|---|
| parent | Optional. Parent entity; default 0, none. |

## Returns

The new mesh: a cube from -1 to 1 on every axis, 2 units wide, with one surface of 24 vertices and 12 triangles. Each face has texture coordinates from 0 to 1.

## Errors

Runtime error `Parent entity does not exist` if `parent` is not 0 and not valid.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
While Not KeyHit(1)
    TurnEntity cube, 0.5, 1, 0
    RenderWorld
    Flip
Wend
End
```
