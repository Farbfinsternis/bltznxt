---
id: command.paintentity
kind: command
title: PaintEntity
symbol: PaintEntity
category: commands/3d/brushes
summary: Replaces the material on a single entity and keeps its underlying surface materials.
compat: original
see: [command.getentitybrush, command.paintmesh, command.paintsurface, command.brushcolor, command.brushalpha]
aliases: [entity material, tint model, repaint]
---

## Syntax

```blitz
PaintEntity entity, brush
```

## Parameters

| Parameter | Description |
| --- | --- |
| entity | A mesh, sprite, MD2 model, plane or terrain. |
| brush | A brush handle, for example from `CreateBrush`. |

The entity receives a copy of the complete brush. Previous entity settings such as `EntityAlpha` and `EntityColor` are replaced. Editing the brush later leaves the entity unchanged until you paint it again.

On a mesh, the renderer multiplies the entity and surface colours and opacity. An entity texture overrides a surface texture in the same layer. To replace the materials of all surfaces themselves, use `PaintMesh`.

## Errors

Passing a camera, light or pivot stops the program with `Entity is not a model`.

## Example

The cube starts invisible. Painting it with a fresh brush replaces its zero opacity with the default opacity of 1.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
camera = CreateCamera()
box = CreateCube()
PositionEntity box,0,0,5
RotateEntity box,20,30,0
EntityAlpha box,0
paint = CreateBrush(255,160,40)
BrushFX paint,1
PaintEntity box,paint
FreeBrush paint
RenderWorld
Flip
WaitKey
End
```
