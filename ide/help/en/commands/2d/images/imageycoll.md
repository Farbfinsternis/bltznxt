---
id: command.imageycoll
kind: command
title: ImageYColl
symbol: ImageYColl
category: commands/2d/images
summary: Returns the y middle of the area where the rectangles of two images overlap.
compat: new
see: [command.imagexcoll, command.imagesoverlap]
aliases: [collision point]
---

## Syntax

```blitz
y = ImageYColl(image1, x1, y1, image2, x2, y2)
```

## Parameters

| Parameter | Description |
|---|---|
| image1, x1, y1 | The first image and where its handle is. |
| image2, x2, y2 | The second image and where its handle is. |

## Returns

The y coordinate of the middle of the overlap; 0 if they do not overlap.

## Differences to Blitz3D

Blitz3D does not have `ImageYColl`.

## Example

```blitz
Graphics 640, 480, 0, 2
a = CreateImage(20, 20) : b = CreateImage(20, 20)
Text 10, 10, "y: " + ImageYColl(a, 0, 0, b, 5, 12)
WaitKey
End
```
