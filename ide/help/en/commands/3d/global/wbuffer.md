---
id: command.wbuffer
kind: command
title: WBuffer
symbol: WBuffer
category: commands/3d/global
summary: Has no effect in BLTZNXT; it switched the w-buffer.
compat: changed
see: [command.graphics3d]
aliases: [render setting, quality]
---

## Syntax

```blitz
WBuffer enable
```

## Parameters

| Parameter | Description |
|---|---|
| enable | True or False; ignored. |

## Returns

Nothing.

## Differences to Blitz3D

Blitz3D switched the w-buffer of Direct3D 7. OpenGL 3.3 draws in 32 bit with a normal depth buffer, so there is nothing to switch.

## Example

```blitz
Graphics3D 640, 480, 0, 2
WBuffer True
Text 10, 10, "WBuffer has no effect"
Flip
WaitKey
End
```
