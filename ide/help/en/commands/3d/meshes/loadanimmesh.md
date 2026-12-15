---
id: command.loadanimmesh
kind: command
title: LoadAnimMesh
symbol: LoadAnimMesh
category: commands/3d/meshes
summary: Loads a model with its hierarchy and animation.
compat: extended
see: [command.loadmesh, command.animate, command.findchild, command.loadanimseq, command.extractanimseq]
aliases: [load animated model, b3d, character, skeleton, glTF, glb]
---

## Syntax

```blitz
entity = LoadAnimMesh(file$[, parent])
```

## Parameters

| Parameter | Description |
|---|---|
| file$ | A .b3d, .x, .3ds, .gltf or .glb file. |
| parent | Optional. Parent entity; default 0, none. |

## Returns

The root entity of the model, or 0 if the file cannot be loaded. Unlike `LoadMesh` the parts of the model stay separate entities with their names, so `FindChild` finds them, and bones and animation are kept. The animation stands at frame 0 of sequence 0 until `Animate` starts it. The root is often a pivot, not a mesh: mesh commands need the child that holds the geometry.

## Errors

Runtime error `Parent entity does not exist` if `parent` is not 0 and not valid.

## Differences to Blitz3D

BLTZNXT also reads glTF 2.0 (.gltf and binary .glb), with skinning, animations and morph targets, as `LoadMesh` does.

## Example

Needs an animated model `man.b3d` in the program folder.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
man = LoadAnimMesh("man.b3d")
If man = 0 Then RuntimeError "Cannot load man.b3d"
PositionEntity man, 0, 0, 10
Animate man
While Not KeyHit(1)
    UpdateWorld
    RenderWorld
    Flip
Wend
End
```
