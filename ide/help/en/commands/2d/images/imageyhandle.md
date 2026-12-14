---
id: command.imageyhandle
kind: command
title: ImageYHandle
symbol: ImageYHandle
category: commands/2d/images
summary: Returns the y position of the handle of an image.
compat: original
see: [command.imagexhandle, command.handleimage]
aliases: [hotspot]
---

## Syntax

```blitz
y = ImageYHandle(image)
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |

## Returns

The y coordinate of the handle inside the image.

## Example

```blitz
Graphics 640, 480, 0, 2
img = CreateImage(40, 20)
HandleImage img, 0, 20
Text 10, 10, "y handle: " + ImageYHandle(img)
WaitKey
End
```
