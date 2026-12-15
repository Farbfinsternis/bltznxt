---
id: command.loadbrush
kind: command
title: LoadBrush
symbol: LoadBrush
category: commands/3d/brushes
summary: Loads an image as the first texture of a new brush.
compat: original
see: [command.createbrush, command.brushtexture, command.getbrushtexture, command.freebrush]
aliases: [image material, textured brush, tiling]
---

## Syntax

```blitz
brush = LoadBrush(file$[, flags[, uScale#[, vScale#]]])
```

## Parameters

| Parameter | Description |
| --- | --- |
| file$ | Path to the texture image. |
| flags | Optional `LoadTexture` flags. The default is 1 for a colour texture. |
| uScale#, vScale# | Optional horizontal and vertical texture scales. Both default to 1. |

## Returns

A brush handle with the image in layer 0. The scale arguments work like `ScaleTexture`. To reuse a texture you have already loaded, use `BrushTexture` with an existing brush.

## Errors

An unreadable image returns 0. Check the result before painting.

## Example

Place `tiles.png` in the working directory. If the image is missing, the cube appears magenta so you can spot the fallback.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
camera = CreateCamera()
box = CreateCube()
PositionEntity box,0,0,5
RotateEntity box,20,30,0
paint = LoadBrush("tiles.png",1,0.5,0.5)
If paint = 0 Then paint = CreateBrush(255,0,255)
BrushFX paint,1
PaintEntity box,paint
FreeBrush paint
RenderWorld
Flip
WaitKey
End
```
