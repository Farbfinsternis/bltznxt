---
id: command.modifyterrain
kind: command
title: ModifyTerrain
symbol: ModifyTerrain
category: commands/3d/terrain
summary: Changes one height sample in a terrain grid.
compat: original
see: [command.terrainheight, command.terrainsize, command.terraindetail, command.createterrain]
aliases: [sculpt, deform terrain, raise ground]
---

## Syntax

```blitz
ModifyTerrain terrain, x, z, height#[, realtime]
```

## Parameters

| Parameter | Description |
| --- | --- |
| terrain | Handle returned by `CreateTerrain` or `LoadTerrain`. |
| x, z | Integer grid coordinates from 0 through `TerrainSize(terrain)`, inclusive. |
| height# | Local height from 0 to 1. Use the Y scale of the terrain for taller hills. |
| realtime | Optional. Use `True` for individual changes during play. The default is `False` for batch edits. |

The new height is available to `TerrainHeight` immediately. With the default setting, the renderer can rebuild its detail information after a batch of edits. With `True`, it can update the affected region directly when the existing detail information is current.

Heights are stored as bytes. For example, 0.5 becomes 127/255. Keep values in range because values above 1 can wrap around. Coordinates outside the grid are ignored.

## Example

Raise the far edge and read the matching point on the near edge. The two coordinates share a sample.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
land = CreateTerrain(32)
ModifyTerrain land,10,TerrainSize(land),1.0
Text 20,20,"Near edge: " + TerrainHeight(land,10,0)
Flip
WaitKey
End
```
