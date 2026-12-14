---
id: command.atan2
kind: command
title: ATan2
symbol: ATan2
category: commands/basics/math
summary: Returns the angle in degrees of the direction from the origin to the point x, y.
compat: original
see: [command.atan, command.sin, command.cos]
aliases: [arctan2, angle between points, direction]
---

## Syntax

```blitz
deg# = ATan2(y#, x#)
```

## Parameters

| Parameter | Description |
|---|---|
| y# | Vertical distance. Note that `y` comes first. |
| x# | Horizontal distance. |

## Returns

An angle from -180 to 180 degrees. 0 points along the positive x axis, 90 along the positive y axis. Unlike [ATan](help:command.atan), the signs of both values decide the quadrant: `ATan2(1, -1)` is 135, `ATan2(-1, -1)` is -135.

## Example

```blitz
; Direction from a player to a target
px# = 100 : py# = 100
tx# = 50 : ty# = 150
angle# = ATan2(ty - py, tx - px)
Print "Turn to " + angle + " degrees"
```
