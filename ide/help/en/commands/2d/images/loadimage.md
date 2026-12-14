---
id: command.loadimage
kind: command
title: LoadImage
symbol: LoadImage
category: commands/2d/images
summary: Loads a picture file as an image.
compat: original
see: [command.loadanimimage, command.drawimage, command.freeimage, command.maskimage]
aliases: [load picture, load sprite, bmp, png, jpg]
---

## Syntax

```blitz
image = LoadImage(bmpfile$)
```

## Parameters

| Parameter | Description |
|---|---|
| bmpfile$ | A picture file: BMP, PNG, JPG, TGA, GIF (first picture), PSD or PCX. |

## Returns

The image, or 0 if the file is missing or cannot be read; then a line goes to the error output as well. The image is masked with black: black pixels are not drawn by `DrawImage` (see [MaskImage](help:command.maskimage)). With [AutoMidHandle](help:command.automidhandle) on, the handle is in the middle.

## Example

```blitz
Graphics 640, 480, 0, 2
img = LoadImage("player.png")
If img = 0 Then RuntimeError "player.png not found"
DrawImage img, 100, 100
WaitKey
End
```
