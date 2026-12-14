---
id: command.unlockbuffer
kind: command
title: UnlockBuffer
symbol: UnlockBuffer
category: commands/2d/graphics
summary: Unlocks a buffer locked with LockBuffer.
compat: original
see: [command.lockbuffer]
aliases: [pixel access, unlock]
---

## Syntax

```blitz
UnlockBuffer [buffer]
```

## Parameters

| Parameter | Description |
|---|---|
| buffer | Optional. The buffer: `BackBuffer()`, `FrontBuffer()`, `ImageBuffer(...)` or `TextureBuffer(...)`. Default: the buffer set with `SetBuffer`. |

## Returns

Nothing. The pixels written while it was locked become part of the buffer.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
LockBuffer BackBuffer()
For x = 0 To 639
    WritePixelFast x, 240, $FFFFFF
Next
UnlockBuffer BackBuffer()
Flip
WaitKey
End
```
