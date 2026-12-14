---
id: command.freeimage
kind: command
title: FreeImage
symbol: FreeImage
category: commands/2d/images
summary: Frees an image.
compat: original
see: [command.loadimage, command.createimage]
aliases: [delete image, release]
---

## Syntax

```blitz
FreeImage image
```

## Parameters

| Parameter | Description |
|---|---|
| image | An image from `LoadImage`, `LoadAnimImage`, `CreateImage` or `CopyImage`. |

## Returns

Nothing. The image must not be used afterwards. `Graphics` and `EndGraphics` free all images anyway.

## Example

```blitz
Graphics 640, 480, 0, 2
img = CreateImage(64, 64)
FreeImage img
Text 10, 10, "Freed"
WaitKey
End
```
