---
id: command.copyrect
kind: command
title: CopyRect
symbol: CopyRect
category: commands/2d/graphics
summary: Copies a rectangle of pixels from one buffer to another.
compat: original
see: [command.copypixel, command.setbuffer]
aliases: [blit, copy area, grab]
---

## Syntax

```blitz
CopyRect source_x, source_y, width, height, dest_x, dest_y[, src_buffer][, dest_buffer]
```

## Parameters

| Parameter | Description |
|---|---|
| source_x, source_y | Top left corner in the source buffer. |
| width, height | Size of the rectangle. |
| dest_x, dest_y | Top left corner in the destination buffer. |
| src_buffer | Optional. Source buffer; default the current buffer. |
| dest_buffer | Optional. Destination buffer; default the current buffer. |

## Returns

Nothing. The pixels are copied unchanged, without mask; source and destination may be the same buffer.

## Example

```blitz
Graphics 640, 480, 0, 2
Oval 10, 10, 60, 60
For i = 1 To 5
    CopyRect 10, 10, 60, 60, 10 + i * 80, 10
Next
WaitKey
End
```
