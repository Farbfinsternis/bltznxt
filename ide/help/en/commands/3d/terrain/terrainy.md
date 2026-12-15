---
id: command.terrainy
kind: command
title: TerrainY
symbol: TerrainY
category: commands/3d/terrain
summary: Returns the world Y coordinate of the terrain surface at a point projected along the terrain’s local Y axis.
compat: original
see: [command.terrainx, command.terrainz, command.terrainheight]
aliases: [projection, world Y, ground height]
---

## Syntax

```blitz
surfaceY# = TerrainY(terrain, worldX#, worldY#, worldZ#)
```

## Parameters

| Parameter | Description |
| --- | --- |
| terrain | Handle returned by `CreateTerrain` or `LoadTerrain`. |
| worldX#, worldY#, worldZ# | Coordinates of the query point in world space. Pass the same point to all three terrain functions. |

## Returns

The Y component of the projected point in world space. BLTZNXT converts the query point to terrain space, interpolates the four surrounding height samples along X and Z, then transforms the surface point back to world space.

For an upright terrain, the result is the ground height at the supplied X and Z. On a tilted terrain, the input Y can affect which part of the grid you sample. Samples outside the grid contribute zero local height.

## Example

Halfway between a low sample and a high sample, the interpolated local height is 0.5. Scaling by 10 and raising the terrain by 2 gives a world height of 7.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
land = CreateTerrain(32)
ModifyTerrain land,5,4,1.0
ScaleEntity land,1,10,1
PositionEntity land,0,2,0
Text 20,20,"Ground: " + TerrainY(land,4.5,0,4)
Flip
WaitKey
End
```
