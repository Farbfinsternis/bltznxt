---
id: command.loadterrain
kind: command
title: LoadTerrain
symbol: LoadTerrain
category: commands/3d/terrain
summary: Builds a terrain from an image, using the brightest colour channel of each pixel as its height.
compat: original
see: [command.createterrain, command.terrainheight, command.terrainsize, command.terrainy]
aliases: [heightmap, elevation map, landscape]
---

## Syntax

```blitz
land = LoadTerrain(file$[, parent])
```

## Parameters

| Parameter | Description |
| --- | --- |
| file$ | Path to a square heightmap image. Its width must be a power of two. |
| parent | Optional parent entity. The default is 0 for a terrain at the scene root. |

## Returns

A terrain entity. Black gives height 0 and white gives 1. For a coloured pixel the largest of red, green and blue is divided by 255, so pure red also gives 1. Alpha has no effect.

The bottom left pixel becomes grid point (0, 0). The top row of a 64 by 64 image becomes row 63. Use `ScaleEntity` to stretch the height range.

## Errors

Loading stops with `Unable to load heightmap image` if the file cannot be read, `Terrain must be square` for a rectangular image or `Illegal terrain size` for an invalid width.

## Example

Place a 64 by 64 image named `hill.png` beside the program. Paint the bottom left pixel white and the top left black. The two readings should be 1 and 0.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
land = LoadTerrain("hill.png")
lastRow = TerrainSize(land)-1
Text 20,20,"Bottom left: " + TerrainHeight(land,0,0)
Text 20,44,"Top left: " + TerrainHeight(land,0,lastRow)
Flip
WaitKey
End
```
