---
id: command.terrainsize
kind: command
title: TerrainSize
symbol: TerrainSize
category: commands/3d/terrain
summary: Returns the number of grid cells along one side of a terrain before scaling.
compat: original
see: [command.createterrain, command.loadterrain, command.terrainheight, command.modifyterrain]
aliases: [grid width, resolution]
---

## Syntax

```blitz
size = TerrainSize(terrain)
```

## Parameters

| Parameter | Description |
| --- | --- |
| terrain | Handle returned by `CreateTerrain` or `LoadTerrain`. |

## Returns

The integer size passed to `CreateTerrain` or the width in pixels of the loaded heightmap. Scaling the entity leaves this count unchanged.

Loop from 0 to size minus one to visit each stored sample once. The coordinate equal to size shares its sample with coordinate 0 on the same axis.

## Example

The grid still has 32 cells per side after scaling. Its width in world units is now 96.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
land = CreateTerrain(32)
ScaleEntity land,3,10,3
cells = TerrainSize(land)
Text 20,20,"Cells: " + cells
Text 20,44,"Width: " + cells*3
Flip
WaitKey
End
```
