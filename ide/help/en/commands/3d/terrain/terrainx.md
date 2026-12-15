---
id: command.terrainx
kind: command
title: TerrainX
symbol: TerrainX
category: commands/3d/terrain
summary: Returns the world X coordinate of the terrain surface at a point projected along the terrain’s local Y axis.
compat: original
see: [command.terrainy, command.terrainz, command.terrainheight]
aliases: [projection, world X, ground position]
---

## Syntax

```blitz
surfaceX# = TerrainX(terrain, worldX#, worldY#, worldZ#)
```

## Parameters

| Parameter | Description |
| --- | --- |
| terrain | Handle returned by `CreateTerrain` or `LoadTerrain`. |
| worldX#, worldY#, worldZ# | Coordinates of the query point in world space. Pass the same point to all three terrain functions. |

## Returns

The X component of the projected point in world space. BLTZNXT converts the query point to terrain space, interpolates the four surrounding height samples along X and Z, then transforms the surface point back to world space.

On an upright terrain the result matches the input X. If the terrain is tilted, moving along its local Y axis can also change the world X coordinate. Samples outside the grid contribute zero local height.

## Example

Tilt a flat terrain around its Z axis. Compare the original X with the projected X.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
land = CreateTerrain(32)
RotateEntity land,0,0,30
surfaceX# = TerrainX(land,12,4,12)
Text 20,20,"Original X: 12"
Text 20,44,"Projected X: " + surfaceX
Flip
WaitKey
End
```
