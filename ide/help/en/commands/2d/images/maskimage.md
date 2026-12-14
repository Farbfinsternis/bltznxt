---
id: command.maskimage
kind: command
title: MaskImage
symbol: MaskImage
category: commands/2d/images
summary: Sets the colour that DrawImage leaves out.
compat: original
see: [command.drawimage, command.drawblock]
aliases: [transparent colour, colour key, mask]
---

## Syntax

```blitz
MaskImage image, red, green, blue
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| red, green, blue | The colour, 0 to 255 each. |

## Returns

Nothing. Applies to all frames. Loaded and created images start with black; only one colour is masked at a time, so after `MaskImage` black pixels become visible again.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
img = CreateImage(32, 32)
SetBuffer ImageBuffer(img)
Color 255, 0, 255 : Rect 0, 0, 32, 32
Color 255, 255, 255 : Oval 4, 4, 24, 24
SetBuffer BackBuffer()
MaskImage img, 255, 0, 255
ClsColor 0, 80, 0 : Cls
DrawImage img, 100, 100
Flip
WaitKey
End
```
