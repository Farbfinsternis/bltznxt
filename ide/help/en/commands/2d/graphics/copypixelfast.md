---
id: command.copypixelfast
kind: command
title: CopyPixelFast
symbol: CopyPixelFast
category: commands/2d/graphics
summary: Copies one pixel between locked buffers.
compat: original
see: [command.copypixel, command.lockbuffer]
aliases: [copy pixel, fast]
---

## Syntax

```blitz
CopyPixelFast src_x, src_y, src_buffer, dest_x, dest_y[, dest_buffer]
```

## Parameters

| Parameter | Description |
|---|---|
| src_x, src_y | Position in the source buffer. |
| src_buffer | The source buffer. |
| dest_x, dest_y | Position in the destination buffer. |
| dest_buffer | Optional. Destination buffer; default the current buffer. |

## Returns

Nothing. Both buffers must be locked with [LockBuffer](help:command.lockbuffer); otherwise nothing happens.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
img = CreateImage(64, 64)
SetBuffer ImageBuffer(img) : Oval 0, 0, 64, 64 : SetBuffer BackBuffer()
LockBuffer ImageBuffer(img) : LockBuffer BackBuffer()
For y = 0 To 63 : For x = 0 To 63
    CopyPixelFast x, y, ImageBuffer(img), 63 - x + 100, y + 100
Next : Next
UnlockBuffer BackBuffer() : UnlockBuffer ImageBuffer(img)
Flip
WaitKey
End
```
