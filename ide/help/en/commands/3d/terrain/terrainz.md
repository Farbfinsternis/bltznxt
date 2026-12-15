---
id: command.terrainz
kind: command
title: TerrainZ
symbol: TerrainZ
category: commands/3d/terrain
summary: Returns the world Z coordinate of the terrain surface at a point projected along the terrain’s local Y axis.
compat: original
see: [command.terrainx, command.terrainy, command.terrainheight]
aliases: [projection, world Z, ground position]
---

## Syntax

```blitz
surfaceZ# = TerrainZ(terrain, worldX#, worldY#, worldZ#)
```

## Parameters

| Parameter | Description |
| --- | --- |
| terrain | Handle returned by `CreateTerrain` or `LoadTerrain`. |
| worldX#, worldY#, worldZ# | Coordinates of the query point in world space. Pass the same point to all three terrain functions. |

## Returns

The Z component of the projected point in world space. BLTZNXT converts the query point to terrain space, interpolates the four surrounding height samples along X and Z, then transforms the surface point back to world space.

On an upright terrain the result matches the input Z. If the terrain is tilted, moving along its local Y axis can also change the world Z coordinate. Samples outside the grid contribute zero local height.

## Example

Tilt a flat terrain around its X axis. Compare the original Z with the projected Z.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
land = CreateTerrain(32)
RotateEntity land,30,0,0
surfaceZ# = TerrainZ(land,12,4,12)
Text 20,20,"Original Z: 12"
Text 20,44,"Projected Z: " + surfaceZ
Flip
WaitKey
End
```
