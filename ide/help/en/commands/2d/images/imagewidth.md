---
id: command.imagewidth
kind: command
title: ImageWidth
symbol: ImageWidth
category: commands/2d/images
summary: Returns the width of an image.
compat: original
see: [command.imageheight]
aliases: [image size]
---

## Syntax

```blitz
w = ImageWidth(image)
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |

## Returns

The width in pixels; after `ScaleImage`, `ResizeImage` or `RotateImage` the new width. 0 for an invalid image.

## Example

```blitz
Graphics 640, 480, 0, 2
img = CreateImage(64, 32)
Text 10, 10, ImageWidth(img) + " x " + ImageHeight(img)
WaitKey
End
```
