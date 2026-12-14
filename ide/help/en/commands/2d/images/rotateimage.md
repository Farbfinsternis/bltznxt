---
id: command.rotateimage
kind: command
title: RotateImage
symbol: RotateImage
category: commands/2d/images
summary: Turns an image by an angle.
compat: original
see: [command.scaleimage, command.tformfilter]
aliases: [rotate, turn sprite]
---

## Syntax

```blitz
RotateImage image, angle#
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| angle# | Angle in degrees, clockwise. |

## Returns

Nothing. The image is recalculated and grows to the box around the turned picture; the handle moves with it. Turning step by step loses quality: keep the original and turn copies, or prepare frames once at the start.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
arrow = CreateImage(40, 10)
SetBuffer ImageBuffer(arrow) : Color 255, 255, 255 : Rect 0, 0, 40, 10 : SetBuffer BackBuffer()
MidHandle arrow
turned = CopyImage(arrow)
RotateImage turned, 45
DrawImage arrow, 200, 200
DrawImage turned, 300, 200
Flip
WaitKey
End
```
