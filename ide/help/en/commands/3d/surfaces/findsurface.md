---
id: command.findsurface
kind: command
title: FindSurface
symbol: FindSurface
category: commands/3d/surfaces
summary: Finds the surface of a mesh that uses a brush.
compat: original
see: [command.createsurface, command.getsurfacebrush]
aliases: [surface by brush, material]
---

## Syntax

```blitz
surface = FindSurface(mesh, brush)
```

## Parameters

| Parameter | Description |
|---|---|
| mesh | The mesh. |
| brush | The brush to look for. |

## Returns

The first surface whose brush has the same color, alpha, shininess, blend, effects and textures, or 0.

## Errors

Runtime error `Entity is not a mesh` for another entity, `Brush does not exist` for an invalid brush.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
red = CreateBrush(255, 0, 0)
mesh = CreateMesh()
surf = CreateSurface(mesh, red)
RenderWorld
If FindSurface(mesh, red) = surf Then Text 10, 10, "Found the red surface"
Flip
WaitKey
End
```
