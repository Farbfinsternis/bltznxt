---
id: command.stats3d
kind: command
title: Stats3D
symbol: Stats3D
category: commands/3d/global
summary: Returns internal counters of the 3D engine.
compat: original
see: [command.trisrendered]
aliases: [statistics, debug, performance]
---

## Syntax

```blitz
value# = Stats3D(type)
```

## Parameters

| Parameter | Description |
|---|---|
| type | 0 = triangles checked for collisions in the last `UpdateWorld`; 1 and 2 = vertices and triangles of terrains drawn last. Other values up to 9 return 0. |

## Returns

The counter.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
While Not KeyHit(1)
    UpdateWorld
    Text 10, 10, "Collision triangles: " + Stats3D(0)
    RenderWorld
    Flip
Wend
End
```
