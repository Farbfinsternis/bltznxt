---
id: command.saveimage
kind: command
title: SaveImage
symbol: SaveImage
category: commands/2d/images
summary: Saves an image frame as a BMP file.
compat: original
see: [command.loadimage]
aliases: [save picture, export image]
---

## Syntax

```blitz
ok = SaveImage(image, bmpfile$[, frame])
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| bmpfile$ | Name of the file. |
| frame | Optional. Frame number, from 0. Default 0. |

## Returns

1 on success, 0 otherwise. Like `SaveBuffer` it always writes a 24-bit BMP.

## Example

```blitz
Graphics 640, 480, 0, 2
img = CreateImage(32, 32)
SetBuffer ImageBuffer(img) : Oval 0, 0, 32, 32 : SetBuffer FrontBuffer()
If SaveImage(img, "circle.bmp") Then Text 10, 10, "Saved circle.bmp"
WaitKey
End
```
