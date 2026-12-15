---
id: command.terrainshading
kind: command
title: TerrainShading
symbol: TerrainShading
category: commands/3d/terrain
summary: Controls whether lighting follows the slopes of a terrain.
compat: original
see: [command.terraindetail, command.modifyterrain, command.terrainheight]
aliases: [normals, lighting, slopes]
---

## Syntax

```blitz
TerrainShading terrain, enable
```

## Parameters

| Parameter | Description |
| --- | --- |
| terrain | Handle returned by `CreateTerrain` or `LoadTerrain`. |
| enable | Use `True` for slope lighting or `False` for uniform upward normals. The default is `False`. |

When enabled, the renderer uses nearby height samples to calculate a surface normal at each vertex. Slopes facing a directional light appear brighter than slopes facing away. The height data stays the same.

If the terrain looks flat, check the direction of your light and make sure the material is affected by lighting.

## Example

The first view uses upward normals. Press a key to see the same hills lit according to their slopes.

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
RenderWorld
Flip
WaitKey
TerrainShading land,True
RenderWorld
Flip
WaitKey
End
```
