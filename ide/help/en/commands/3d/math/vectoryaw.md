---
id: command.vectoryaw
kind: command
title: VectorYaw
symbol: VectorYaw
category: commands/3d/math
summary: Returns the yaw angle of a direction.
compat: original
see: [command.vectorpitch, command.deltayaw, command.pointentity]
aliases: [direction to angle, heading, atan2]
---

## Syntax

```blitz
yaw# = VectorYaw(x#, y#, z#)
```

## Parameters

| Parameter | Description |
|---|---|
| x#, y#, z# | The direction. |

## Returns

The yaw in degrees, from -180 to 180, that turns an entity looking along +z toward the direction: 0 for +z, 90 for -x, -90 for +x. The height `y#` does not count.

## Errors

None.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
RenderWorld
Text 10, 10, "Toward +x: " + VectorYaw(1, 0, 0)
Text 10, 30, "Toward -x: " + VectorYaw(-1, 0, 0)
Flip
WaitKey
End
```
