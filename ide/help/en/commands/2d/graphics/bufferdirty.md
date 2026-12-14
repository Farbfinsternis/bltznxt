---
id: command.bufferdirty
kind: command
title: BufferDirty
symbol: BufferDirty
category: commands/2d/graphics
summary: Has no effect in BLTZNXT.
compat: original
see: [command.graphicslost]
aliases: [lost surface]
---

## Syntax

```blitz
BufferDirty buffer
```

## Parameters

| Parameter | Description |
|---|---|
| buffer | Any buffer. |

## Returns

Nothing. In Blitz3D it marked a buffer whose contents had to be kept when DirectDraw lost its surfaces. BLTZNXT never loses them.

## Example

```blitz
Graphics 640, 480, 0, 2
BufferDirty BackBuffer()
Text 10, 10, "Nothing to do"
WaitKey
End
```
