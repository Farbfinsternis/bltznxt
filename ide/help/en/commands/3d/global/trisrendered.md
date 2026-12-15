---
id: command.trisrendered
kind: command
title: TrisRendered
symbol: TrisRendered
category: commands/3d/global
summary: Returns the number of triangles the last RenderWorld drew.
compat: original
see: [command.renderworld, command.stats3d]
aliases: [triangle count, polygons, performance]
---

## Syntax

```blitz
n = TrisRendered()
```

## Returns

The number of triangles; useful to check how much of a scene the camera actually draws.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
While Not KeyHit(1)
    RenderWorld
    Text 10, 10, TrisRendered() + " triangles"
    Flip
Wend
End
```
