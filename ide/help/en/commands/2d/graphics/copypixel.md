---
id: command.copypixel
kind: command
title: CopyPixel
symbol: CopyPixel
category: commands/2d/graphics
summary: Copies one pixel, from one buffer to another if needed.
compat: original
since: 0.11.0
see: [command.copypixelfast, command.copyrect]
aliases: [copy pixel]
---

## Syntax

```blitz
CopyPixel src_x, src_y, src_buffer, dest_x, dest_y[, dest_buffer]
```

## Parameters

| Parameter | Description |
|---|---|
| src_x, src_y | Position in the source buffer. |
| src_buffer | The source buffer. |
| dest_x, dest_y | Position in the destination buffer. |
| dest_buffer | Optional. Destination buffer; default the current buffer. |

## Returns

Nothing. Works without `LockBuffer`; before 0.11.0 it did nothing then.

## Example

```blitz
Graphics 640, 480, 0, 2
img = LoadImage("logo.png")
If img
    For i = 1 To 2000
        x = Rand(ImageWidth(img) - 1) : y = Rand(ImageHeight(img) - 1)
        CopyPixel x, y, ImageBuffer(img), x + 100, y + 100, FrontBuffer()
    Next
EndIf
WaitKey
End
```
