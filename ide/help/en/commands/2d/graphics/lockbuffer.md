---
id: command.lockbuffer
kind: command
title: LockBuffer
symbol: LockBuffer
category: commands/2d/graphics
summary: Locks a buffer for fast pixel access with ReadPixelFast and WritePixelFast.
compat: original
see: [command.unlockbuffer, command.readpixelfast, command.writepixelfast]
aliases: [pixel access, lock]
---

## Syntax

```blitz
LockBuffer [buffer]
```

## Parameters

| Parameter | Description |
|---|---|
| buffer | Optional. The buffer: `BackBuffer()`, `FrontBuffer()`, `ImageBuffer(...)` or `TextureBuffer(...)`. Default: the buffer set with `SetBuffer`. |

## Returns

Nothing. While a buffer is locked, the `...Fast` pixel commands work on it, and nothing else should draw into it. Unlock it with [UnlockBuffer](help:command.unlockbuffer) before drawing or `Flip`.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
LockBuffer
For y = 0 To 479
    For x = 0 To 639
        WritePixelFast x, y, (x Xor y) And 255
    Next
Next
UnlockBuffer
Flip
WaitKey
End
```
