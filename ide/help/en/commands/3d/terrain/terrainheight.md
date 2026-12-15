---
id: command.terrainheight
kind: command
title: TerrainHeight
symbol: TerrainHeight
category: commands/3d/terrain
summary: Reads the stored local height at an integer terrain grid point.
compat: original
see: [command.modifyterrain, command.terrainsize, command.terrainy]
aliases: [elevation, grid sample, local height]
---

## Syntax

```blitz
height# = TerrainHeight(terrain, x, z)
```

## Parameters

| Parameter | Description |
| --- | --- |
| terrain | Handle returned by `CreateTerrain` or `LoadTerrain`. |
| x, z | Integer grid coordinates from 0 through `TerrainSize(terrain)`, inclusive. |

## Returns

A value from 0 to 1 in steps of 1/255. The coordinate equal to the terrain size wraps to 0. Coordinates outside the inclusive range return 0.

The result ignores entity position and scale. Use `TerrainY` for the height in world coordinates or to sample between grid points.

## Example

The stored height is about 0.498. Scaling the terrain by 10 raises the world height to about 4.98.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
land = CreateTerrain(32)
ModifyTerrain land,8,6,0.5
ScaleEntity land,1,10,1
Text 20,20,"Local: " + TerrainHeight(land,8,6)
Text 20,44,"World: " + TerrainY(land,8,0,6)
Flip
WaitKey
End
```
