---
id: command.imagexhandle
kind: command
title: ImageXHandle
symbol: ImageXHandle
category: commands/2d/images
summary: Returns the x position of the handle of an image.
compat: original
see: [command.imageyhandle, command.handleimage]
aliases: [hotspot]
---

## Syntax

```blitz
x = ImageXHandle(image)
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |

## Returns

The x coordinate of the handle inside the image.

## Example

```blitz
Graphics 640, 480, 0, 2
img = CreateImage(40, 20)
MidHandle img
Text 10, 10, ImageXHandle(img) + ", " + ImageYHandle(img)
WaitKey
End
```
