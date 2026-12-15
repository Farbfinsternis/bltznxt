---
id: command.brushcolor
kind: command
title: BrushColor
symbol: BrushColor
category: commands/3d/brushes
summary: Sets the red, green and blue components of a brush.
compat: original
see: [command.createbrush, command.brushalpha, command.brushtexture, command.paintentity]
aliases: [RGB, tint, brush colour]
---

## Syntax

```blitz
BrushColor brush, red#, green#, blue#
```

## Parameters

| Parameter | Description |
| --- | --- |
| brush | A brush handle, for example from `CreateBrush`. |
| red#, green#, blue# | Colour components from 0 to 255. White is 255, 255, 255. |

The brush colour tints its textures. When a mesh is drawn, each surface colour is multiplied by the entity colour, channel by channel, and divided by 255. A zero in either colour removes that channel.

Apply the brush again to update an object you painted earlier.

## Example

The first cube keeps its blue colour when the brush changes to yellow for the second cube.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
camera = CreateCamera()
a = CreateCube()
b = CreateCube()
PositionEntity a,-1.4,0,6
PositionEntity b,1.4,0,6
paint = CreateBrush()
BrushFX paint,1
BrushColor paint,40,130,255
PaintEntity a,paint
BrushColor paint,255,210,40
PaintEntity b,paint
FreeBrush paint
RenderWorld
Flip
WaitKey
End
```
