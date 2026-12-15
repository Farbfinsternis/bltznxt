---
id: command.dither
kind: command
title: Dither
symbol: Dither
category: commands/3d/global
summary: Has no effect in BLTZNXT; it switched color dithering.
compat: changed
see: [command.graphics3d]
aliases: [render setting, quality]
---

## Syntax

```blitz
Dither enable
```

## Parameters

| Parameter | Description |
|---|---|
| enable | True or False; ignored. |

## Returns

Nothing.

## Differences to Blitz3D

Blitz3D switched color dithering of Direct3D 7. OpenGL 3.3 draws in 32 bit with a normal depth buffer, so there is nothing to switch.

## Example

```blitz
Graphics3D 640, 480, 0, 2
Dither True
Text 10, 10, "Dither has no effect"
Flip
WaitKey
End
```
