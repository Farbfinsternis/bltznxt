---
id: command.createterrain
kind: command
title: CreateTerrain
symbol: CreateTerrain
category: commands/3d/terrain
summary: Creates a flat square terrain that you can shape one grid point at a time.
compat: original
see: [command.loadterrain, command.modifyterrain, command.terrainsize, command.terraindetail]
aliases: [landscape, height field, ground]
---

## Syntax

```blitz
land = CreateTerrain(size[, parent])
```

## Parameters

| Parameter | Description |
| --- | --- |
| size | Number of cells along each side. Use a positive power of two, such as 32, 64 or 128. |
| parent | Optional parent entity. The default is 0 for a terrain at the scene root. |

## Returns

A terrain entity with every height set to zero. The grid lies in the local XZ plane and starts at the origin. Each cell is one unit wide and deep before scaling.

Use `ModifyTerrain` to raise points and `ScaleEntity` to set the overall height of the landscape. Call `FreeEntity` when you have finished with it.

## Errors

A size such as 48 stops the program with `Illegal terrain size`.

## Example

This hill rises four world units above the grid. Change the middle scale factor to 8 to double its height.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
land = CreateTerrain(32)
For z = 0 To 31
    For x = 0 To 31
        d# = Sqr((x-16)^2 + (z-16)^2)
        If d < 8 Then ModifyTerrain land,x,z,1.0-d/8.0
    Next
Next
ScaleEntity land,1,4,1
camera = CreateCamera()
PositionEntity camera,16,10,-10
RotateEntity camera,18,0,0
light = CreateLight()
RotateEntity light,45,30,0
TerrainShading land,True
RenderWorld
Flip
WaitKey
End
```
