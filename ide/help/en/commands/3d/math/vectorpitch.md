---
id: command.vectorpitch
kind: command
title: VectorPitch
symbol: VectorPitch
category: commands/3d/math
summary: Returns the pitch angle of a direction.
compat: original
see: [command.vectoryaw, command.deltapitch, command.pointentity]
aliases: [direction to angle, elevation]
---

## Syntax

```blitz
pitch# = VectorPitch(x#, y#, z#)
```

## Parameters

| Parameter | Description |
|---|---|
| x#, y#, z# | The direction. |

## Returns

The pitch in degrees, from -90 to 90: negative when the direction points up, positive when it points down, as with `RotateEntity`.

## Errors

None.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
RenderWorld
Text 10, 10, "Up and forward: " + VectorPitch(0, 1, 1)
Flip
WaitKey
End
```
