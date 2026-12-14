---
id: command.rgb
kind: command
title: Rgb
symbol: Rgb
category: commands/2d/graphics
summary: Packs red, green and blue into one colour value for the pixel commands.
compat: new
see: [command.writepixel, command.color]
aliases: [colour value, pack colour, argb]
---

## Syntax

```blitz
value = Rgb(red, green, blue)
```

## Parameters

| Parameter | Description |
|---|---|
| red, green, blue | Colour components from 0 to 255. |

## Returns

The colour as `red * $10000 + green * $100 + blue`, for [WritePixel](help:command.writepixel) and the other pixel commands.

## Differences to Blitz3D

Blitz3D does not have `Rgb`; there you write `(red Shl 16) Or (green Shl 8) Or blue`.

## Example

```blitz
Print Hex(Rgb(255, 128, 0))
```
