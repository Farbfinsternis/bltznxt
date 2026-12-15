---
id: command.getentitybrush
kind: command
title: GetEntityBrush
symbol: GetEntityBrush
category: commands/3d/brushes
summary: Copies the current entity material into a new brush handle.
compat: original
see: [command.paintentity, command.getsurfacebrush, command.getbrushtexture, command.freebrush]
aliases: [copy material, save colour, restore appearance]
---

## Syntax

```blitz
brush = GetEntityBrush(entity)
```

## Parameters

| Parameter | Description |
| --- | --- |
| entity | A mesh, sprite, MD2 model, plane or terrain. |

## Returns

A new brush containing the entity's material settings. A mesh can have different textures on its individual surfaces. Use `GetSurfaceBrush` to inspect those separately.

Edit the copy and apply it with `PaintEntity`, or keep it to restore an earlier appearance. Release the copy with `FreeBrush` when finished.

## Errors

Passing a camera, light or pivot stops the program with `Entity is not a model`.

## Example

Save the blue material before highlighting the cube in yellow. Press a key to restore the saved appearance.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
camera = CreateCamera()
box = CreateCube()
PositionEntity box,0,0,5
RotateEntity box,20,30,0
EntityFX box,1
EntityColor box,50,140,255
saved = GetEntityBrush(box)
EntityColor box,255,230,30
RenderWorld
Flip
WaitKey
PaintEntity box,saved
FreeBrush saved
RenderWorld
Flip
WaitKey
End
```
