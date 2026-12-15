---
id: command.loadermatrix
kind: command
title: LoaderMatrix
symbol: LoaderMatrix
category: commands/3d/global
summary: Sets how the coordinates of a mesh file format are turned when loading.
compat: original
see: [command.loadmesh]
aliases: [axis conversion, coordinate system, import]
---

## Syntax

```blitz
LoaderMatrix file_ext$, xx#, xy#, xz#, yx#, yy#, yz#, zx#, zy#, zz#
```

## Parameters

| Parameter | Description |
|---|---|
| file_ext$ | The file extension, for example "x" or "3ds", without the dot. |
| xx# ... zz# | The 3 x 3 matrix applied to every vertex of a file with that extension: the first three numbers say where the x axis goes, then y, then z. |

## Returns

Nothing. Applies to `LoadMesh` and `LoadAnimMesh` from then on, until the next `Graphics3D`. The defaults: "x" unchanged; "3ds" swaps y and z; "gltf" and "glb" mirror z (BLTZNXT).

## Example

```blitz
Graphics3D 640, 480, 0, 2
LoaderMatrix "x", 1, 0, 0, 0, 1, 0, 0, 0, -1   ; mirror z for this exporter
mesh = LoadMesh("model.x")
If mesh = 0 Then RuntimeError "model.x not found"
End
```
