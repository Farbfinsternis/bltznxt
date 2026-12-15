---
id: command.lightconeangles
kind: command
title: LightConeAngles
symbol: LightConeAngles
category: commands/3d/lights
summary: Sets the cone of a spot light.
compat: original
see: [command.createlight, command.lightrange]
aliases: [spotlight angle, torch, flashlight, cone]
---

## Syntax

```blitz
LightConeAngles light, inner_angle#, outer_angle#
```

## Parameters

| Parameter | Description |
|---|---|
| light | A light from `CreateLight`. |
| inner_angle# | Opening angle in degrees inside which the light is at full strength. Default 0. |
| outer_angle# | Opening angle in degrees outside which there is no light; between the two it fades. Default 90. |

## Returns

Nothing. Only spot lights (type 3) use it.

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
torch = CreateLight(3) : PositionEntity torch, 0, 3, 0 : RotateEntity torch, 90, 0, 0
LightConeAngles torch, 10, 40
While Not KeyHit(1)
    TurnEntity torch, 0, 1, 0, True
    RotateEntity torch, 60, EntityYaw(torch), 0
    RenderWorld
    Flip
Wend
End
```
