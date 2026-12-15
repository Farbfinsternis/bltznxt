---
id: command.terraindetail
kind: command
title: TerrainDetail
symbol: TerrainDetail
category: commands/3d/terrain
summary: Sets the triangle budget for a terrain and optionally smooths changes in the level of detail.
compat: original
see: [command.terrainshading, command.terrainheight, command.terrainsize]
aliases: [LOD, level of detail, tessellation]
---

## Syntax

```blitz
TerrainDetail terrain, detail[, morph]
```

## Parameters

| Parameter | Description |
| --- | --- |
| terrain | Handle returned by `CreateTerrain` or `LoadTerrain`. |
| detail | Target triangle budget. A new terrain starts at 2000. |
| morph | Optional. Set to `True` to blend vertex heights as detail changes. Default `False`. |

The renderer divides the visible terrain into triangles according to the shape of the ground and the camera position. A higher budget can preserve distant ridges but costs more to draw. The actual triangle count depends on the view.

Changing detail leaves the stored heights and grid size intact.

## Example

Press a key to compare the same hills at two detail settings. Look at the outline of the ridges.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
land = CreateTerrain(64)
For z = 0 To 63
    For x = 0 To 63
        ModifyTerrain land,x,z,0.5+0.4*Sin(x*22.5)*Cos(z*22.5)
    Next
Next
ScaleEntity land,1,6,1
camera = CreateCamera()
PositionEntity camera,32,14,-8
RotateEntity camera,22,0,0
light = CreateLight()
RotateEntity light,45,30,0
TerrainShading land,True
TerrainDetail land,100
RenderWorld
Flip
WaitKey
TerrainDetail land,2000
RenderWorld
Flip
WaitKey
End
```
