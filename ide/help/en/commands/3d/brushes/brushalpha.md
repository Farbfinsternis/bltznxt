---
id: command.brushalpha
kind: command
title: BrushAlpha
symbol: BrushAlpha
category: commands/3d/brushes
summary: Sets the opacity of a brush for subsequent painting operations.
compat: original
see: [command.brushblend, command.brushcolor, command.paintentity, command.paintsurface]
aliases: [transparency, opacity, translucent]
---

## Syntax

```blitz
BrushAlpha brush, alpha#
```

## Parameters

| Parameter | Description |
| --- | --- |
| brush | A brush handle, for example from `CreateBrush`. |
| alpha# | Use 0 for transparent, 1 for opaque or a fraction in between. The initial value is 1. |

With normal alpha blending, a lower value lets more of the background show through. Surface and entity opacity multiply. If both are 0.5 the combined opacity is 0.25 before texture alpha.

For a fade that changes every frame, use `EntityAlpha` on the painted entity.

## Example

Look through the blue cube at the orange sphere. Try 1.0 instead of 0.4 to cover it completely.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
camera = CreateCamera()
ball = CreateSphere()
PositionEntity ball,0.8,0,6
EntityColor ball,255,140,20
EntityFX ball,1
box = CreateCube()
PositionEntity box,0,0,4
paint = CreateBrush(40,130,255)
BrushFX paint,1
BrushAlpha paint,0.4
PaintEntity box,paint
FreeBrush paint
RenderWorld
Flip
WaitKey
End
```
