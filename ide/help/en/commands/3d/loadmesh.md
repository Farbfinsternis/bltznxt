---
id: command.loadmesh
kind: command
title: LoadMesh
symbol: LoadMesh
category: commands/3d/meshes
summary: Load a model as a single mesh so you can position, draw and free it as one entity.
compat: extended
aliases: [glTF, GLB, load model, Blender]
---

## Syntax

```blitz
mesh = LoadMesh(file$[, parent])
```

## Parameters

| Parameter | Description |
| --- | --- |
| file$ | Path to a .3ds, .x, .b3d, .gltf or .glb model. Relative paths start at the program's working directory. |
| parent | Optional parent entity. The default is 0, which places the mesh at the root of the scene. |

## Returns

The handle of the new mesh, or 0 if loading fails. Use `FreeEntity` when you no longer need it.

For a glTF scene, BLTZNXT applies node transforms and combines the geometry into a single static mesh. Use `LoadAnimMesh` if you need the hierarchy or animation.

## Errors

Check the handle before passing it to another entity command. If a glTF model uses separate buffers or textures, keep those files at the paths referenced by the model.

## Differences to Blitz3D

BLTZNXT also reads glTF 2.0 models, including binary GLB files. You can export a static object from Blender as GLB and load it directly.

## Example

Place a small model named `crate.glb` in the working directory. The pivot turns the crate about its parent. Press Escape to close the window.

```blitz
Graphics3D 800,600,0,2
SetBuffer BackBuffer()
camera = CreateCamera()
light = CreateLight()
pivot = CreatePivot()
PositionEntity pivot,0,0,5
crate = LoadMesh("crate.glb",pivot)
If crate = 0 Then RuntimeError "Cannot load crate.glb"

While Not KeyHit(1)
    TurnEntity pivot,0,1,0
    RenderWorld
    Flip
Wend
FreeEntity pivot
End
```
