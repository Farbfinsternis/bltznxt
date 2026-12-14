---
id: command.imagescoll
kind: command
title: ImagesColl
symbol: ImagesColl
category: commands/2d/images
summary: Same as ImagesOverlap.
compat: new
see: [command.imagesoverlap, command.imagexcoll]
aliases: [collision]
---

## Syntax

```blitz
hit = ImagesColl(image1, x1, y1, image2, x2, y2)
```

## Parameters

| Parameter | Description |
|---|---|
| image1, x1, y1 | The first image and where its handle is. |
| image2, x2, y2 | The second image and where its handle is. |

## Returns

The result of [ImagesOverlap](help:command.imagesoverlap).

## Differences to Blitz3D

Blitz3D does not have `ImagesColl`.

## Example

```blitz
Graphics 640, 480, 0, 2
a = CreateImage(20, 20) : b = CreateImage(20, 20)
Text 10, 10, "Overlap: " + ImagesColl(a, 0, 0, b, 10, 10)
WaitKey
End
```
