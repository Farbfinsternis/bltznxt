---
id: command.imageheight
kind: command
title: ImageHeight
symbol: ImageHeight
category: commands/2d/images
summary: Returns the height of an image.
compat: original
see: [command.imagewidth]
aliases: [image size]
---

## Syntax

```blitz
h = ImageHeight(image)
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |

## Returns

The height in pixels; 0 for an invalid image.

## Example

```blitz
Graphics 640, 480, 0, 2
img = CreateImage(64, 32)
RotateImage img, 90
Text 10, 10, "After turning: " + ImageWidth(img) + " x " + ImageHeight(img)
WaitKey
End
```
