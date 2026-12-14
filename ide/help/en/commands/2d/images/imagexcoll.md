---
id: command.imagexcoll
kind: command
title: ImageXColl
symbol: ImageXColl
category: commands/2d/images
summary: Returns the x middle of the area where the rectangles of two images overlap.
compat: new
see: [command.imageycoll, command.imagesoverlap]
aliases: [collision point]
---

## Syntax

```blitz
x = ImageXColl(image1, x1, y1, image2, x2, y2)
```

## Parameters

| Parameter | Description |
|---|---|
| image1, x1, y1 | The first image and where its handle is. |
| image2, x2, y2 | The second image and where its handle is. |

## Returns

The x coordinate of the middle of the overlap, for example to place an explosion; 0 if they do not overlap.

## Differences to Blitz3D

Blitz3D does not have `ImageXColl`.

## Example

```blitz
Graphics 640, 480, 0, 2
a = CreateImage(20, 20) : b = CreateImage(20, 20)
Text 10, 10, "Hit at " + ImageXColl(a, 0, 0, b, 10, 10) + ", " + ImageYColl(a, 0, 0, b, 10, 10)
WaitKey
End
```
