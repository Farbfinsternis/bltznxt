---
id: command.lightcolor
kind: command
title: LightColor
symbol: LightColor
category: commands/3d/lights
summary: Sets the color of a light.
compat: original
see: [command.createlight, command.ambientlight]
aliases: [light colour, brightness, negative light]
---

## Syntax

```blitz
LightColor light, red#, green#, blue#
```

## Parameters

| Parameter | Description |
|---|---|
| light | A light from `CreateLight`. |
| red#, green#, blue# | The color, normally 0 to 255. Default 255, 255, 255. Larger values make it brighter; negative values darken what it shines on, for fake shadows. |

## Returns

Nothing.

## Errors

Runtime error `Entity does not exist` if `light` is not valid, and `Entity is not a light` for another entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera() : PositionEntity cam, 0, 4, -6 : RotateEntity cam, 35, 0, 0
floor = CreateCube() : ScaleEntity floor, 6, 0.1, 6 : PositionEntity floor, 0, -1, 0
ball = CreateSphere(24)
AmbientLight 30, 30, 30
sun = CreateLight() : RotateEntity sun, 45, 30, 0
LightColor sun, 255, 160, 80
RenderWorld
Flip
WaitKey
End
```
