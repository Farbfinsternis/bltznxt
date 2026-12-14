---
id: command.automidhandle
kind: command
title: AutoMidHandle
symbol: AutoMidHandle
category: commands/2d/images
summary: Gives all images loaded or created from now on a handle in the middle.
compat: original
see: [command.midhandle, command.handleimage]
aliases: [centre handle, default hotspot]
---

## Syntax

```blitz
AutoMidHandle enable
```

## Parameters

| Parameter | Description |
|---|---|
| enable | True for a handle in the middle, False for the top left corner. |

## Returns

Nothing. Affects `LoadImage`, `LoadAnimImage` and `CreateImage` after the call; images that exist keep their handle.

## Example

```blitz
Graphics 640, 480, 0, 2
AutoMidHandle True
img = CreateImage(10, 6)
Text 10, 10, "Handle: " + ImageXHandle(img) + ", " + ImageYHandle(img)
WaitKey
End
```
