---
id: command.brushblend
kind: command
title: BrushBlend
symbol: BrushBlend
category: commands/3d/brushes
summary: Chooses how a painted object blends with the scene behind it.
compat: original
see: [command.brushalpha, command.brushfx, command.brushtexture, command.paintentity]
aliases: [additive, multiply, alpha blending]
---

## Syntax

```blitz
BrushBlend brush, mode
```

## Parameters

| Parameter | Description |
| --- | --- |
| brush | A brush handle, for example from `CreateBrush`. |
| mode | Use 0 for the default, 1 for alpha, 2 for multiply or 3 for additive blending. |

- 0 leaves the blend mode unset. An entity with this setting respects the surface mode.
- 1 mixes the object with the background according to its opacity.
- 2 multiplies the colours. White leaves the background unchanged and black darkens it completely.
- 3 adds the source colour weighted by its alpha. This works well for glowing objects against a dark background.

A nonzero entity mode overrides the surface mode. Use `TextureBlend` to control how texture layers combine within a material.

## Example

The blue sphere adds light to the red cube behind it. Try mode 1 to see the opaque sphere instead.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
camera = CreateCamera()
box = CreateCube()
PositionEntity box,0,0,6
EntityColor box,180,30,30
EntityFX box,1
ball = CreateSphere()
PositionEntity ball,0.6,0,3.8
paint = CreateBrush(20,50,200)
BrushFX paint,1
BrushBlend paint,3
PaintEntity ball,paint
FreeBrush paint
RenderWorld
Flip
WaitKey
End
```
