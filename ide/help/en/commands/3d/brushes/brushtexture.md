---
id: command.brushtexture
kind: command
title: BrushTexture
symbol: BrushTexture
category: commands/3d/brushes
summary: Assigns a texture and frame to one layer of a brush.
compat: original
see: [command.getbrushtexture, command.loadbrush, command.paintentity, command.paintsurface]
aliases: [texture layer, animated texture, material map]
---

## Syntax

```blitz
BrushTexture brush, texture[, frame[, index]]
```

## Parameters

| Parameter | Description |
| --- | --- |
| brush | A brush handle, for example from `CreateBrush`. |
| texture | A handle from `CreateTexture`, `LoadTexture` or `LoadAnimTexture`. Use 0 to clear this layer. |
| frame | Optional frame number starting at 0. An unavailable frame falls back to frame 0 when drawn. |
| index | Optional layer number from 0 to 7. Default 0. |

The brush stores eight layers. The renderer uses up to four active layers in ascending index order. An index outside the range is ignored.

When an entity and one of its surfaces both supply a texture at the same index, the entity texture takes precedence. Clearing the entity layer lets the surface texture show through.

## Example

Create a two-colour texture in memory. Switch back to the screen buffer before drawing the cube.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
camera = CreateCamera()
box = CreateCube()
PositionEntity box,0,0,5
RotateEntity box,20,30,0
tex = CreateTexture(64,64)
SetBuffer TextureBuffer(tex)
ClsColor 20,80,150
Cls
Color 255,200,30
Rect 0,0,32,64
SetBuffer BackBuffer()
paint = CreateBrush()
BrushTexture paint,tex
BrushFX paint,1
PaintEntity box,paint
FreeBrush paint
RenderWorld
Flip
FreeTexture tex
WaitKey
End
```
