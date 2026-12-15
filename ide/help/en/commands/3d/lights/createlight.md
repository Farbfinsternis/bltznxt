---
id: command.createlight
kind: command
title: CreateLight
symbol: CreateLight
category: commands/3d/lights
summary: Creates a light.
compat: original
see: [command.lightcolor, command.lightrange, command.lightconeangles, command.ambientlight]
aliases: [lamp, sun, spotlight, point light]
---

## Syntax

```blitz
light = CreateLight([type][, parent])
```

## Parameters

| Parameter | Description |
|---|---|
| type | Optional. 1 = directional, like the sun (default); 2 = point, shining in all directions from its position; 3 = spot, a cone along its z axis. |
| parent | Optional. Parent entity; default 0. |

## Returns

The light, an entity: move and turn it like others. A directional light shines along its z axis from infinitely far, so only its rotation counts; a new one points forward, the same way as the camera. Up to 8 lights are used at a time; the rest have no effect. Lighting is calculated per pixel.

## Errors

Runtime error `Parent entity does not exist` if `parent` is not 0 and not valid.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera() : PositionEntity cam, 0, 4, -6 : RotateEntity cam, 35, 0, 0
floor = CreateCube() : ScaleEntity floor, 6, 0.1, 6 : PositionEntity floor, 0, -1, 0
ball = CreateSphere(24)
AmbientLight 30, 30, 30
lamp = CreateLight(2) : PositionEntity lamp, 0, 2, 0 : LightRange lamp, 3
t# = 0
While Not KeyHit(1)
    t = t + 2
    PositionEntity lamp, Sin(t) * 3, 1, Cos(t) * 3
    RenderWorld
    Flip
Wend
End
```
