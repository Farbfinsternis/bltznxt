---
id: command.getbrushtexture
kind: command
title: GetBrushTexture
symbol: GetBrushTexture
category: commands/3d/brushes
summary: Returns a new texture handle for a specified brush layer.
compat: original
see: [command.brushtexture, command.loadbrush, command.getsurfacebrush, command.freebrush]
aliases: [empty layer, texture handle, texture buffer]
---

## Syntax

```blitz
tex = GetBrushTexture(brush[, index])
```

## Parameters

| Parameter | Description |
| --- | --- |
| brush | A brush handle, for example from `CreateBrush`. |
| index | Optional layer number from 0 to 7. Default 0. |

## Returns

A new handle that shares the layer's texture data. Release the handle with `FreeTexture` when you finish using it. The brush keeps its own reference.

An empty layer also returns a handle. On that handle `TextureName` gives an empty string and `TextureBuffer` gives 0. Checking the handle alone cannot tell you whether an image is present.

## Errors

An invalid brush handle or an index outside 0 to 7 returns 0.

## Example

Layer 0 contains an image. Layer 1 is empty. Both handles are valid, but only the first has a drawing buffer.

```blitz
Graphics3D 640,480,0,2
SetBuffer BackBuffer()
paint = CreateBrush()
imageTex = CreateTexture(32,32)
BrushTexture paint,imageTex
For layer = 0 To 1
    tex = GetBrushTexture(paint,layer)
    hasBuffer = (TextureBuffer(tex) <> 0)
    Text 20,20+layer*24,"Layer " + layer + " has buffer: " + hasBuffer
    FreeTexture tex
Next
FreeBrush paint
FreeTexture imageTex
Flip
WaitKey
End
```
