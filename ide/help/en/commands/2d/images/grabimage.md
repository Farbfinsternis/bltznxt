---
id: command.grabimage
kind: command
title: GrabImage
symbol: GrabImage
category: commands/2d/images
summary: Copies part of the current buffer into an image.
compat: original
since: 0.11.0
see: [command.createimage, command.setbuffer]
aliases: [capture, screenshot to image, copy screen]
---

## Syntax

```blitz
GrabImage image, x, y[, frame]
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |
| x, y | Position in the current buffer; the `Origin` of the buffer and the handle of the image apply, as for `DrawImage`. |
| frame | Optional. Frame number, from 0. Default 0. |

## Returns

Nothing. A rectangle the size of the image is copied from the current buffer, which can be the screen or another image. Pixels outside the buffer keep their old content. Before 0.11.0 it always read the screen and ignored `Origin` and the handle.

## Example

```blitz
Graphics 640, 480, 0, 2
Color 0, 200, 255
Oval 0, 0, 40, 40
img = CreateImage(40, 40)
GrabImage img, 0, 0
Cls
For i = 0 To 5
    DrawImage img, i * 60, 100
Next
WaitKey
End
```
