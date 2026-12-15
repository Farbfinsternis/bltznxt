---
id: command.lightrange
kind: command
title: LightRange
symbol: LightRange
category: commands/3d/lights
summary: Sets how far a point or spot light reaches.
compat: original
see: [command.createlight, command.lightconeangles]
aliases: [light radius, falloff, attenuation]
---

## Syntax

```blitz
LightRange light, range#
```

## Parameters

| Parameter | Description |
|---|---|
| light | A light from `CreateLight`. |
| range# | The distance. Default 1000. |

## Returns

Nothing. The light becomes weaker with distance: up to the range it has its full color, beyond it fades as range divided by distance. A directional light ignores it.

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
lamp = CreateLight(2) : PositionEntity lamp, 0, 1, 0
r# = 1
While Not KeyHit(1)
    r = r + (KeyDown(200) - KeyDown(208)) * 0.05
    If r < 0.1 Then r = 0.1
    LightRange lamp, r
    RenderWorld
    Text 10, 10, "Range " + r + " (Up/Down)"
    Flip
Wend
End
```
