---
id: command.cos
kind: command
title: Cos
symbol: Cos
category: commands/basics/math
summary: Returns the cosine of an angle given in degrees.
compat: original
see: [command.sin, command.tan, command.acos]
aliases: [cosine, trigonometry]
---

## Syntax

```blitz
value# = Cos(deg#)
```

## Parameters

| Parameter | Description |
|---|---|
| deg# | Angle in degrees. Any value; 360 is a full turn. |

## Returns

The cosine of the angle, from -1.0 to 1.0.

> **Note:** The result keeps more precision than a float variable until it is stored, as in Blitz3D. Compare results with a tolerance instead of `=`.

## Example

```blitz
; Move a point 10 units in the direction of an angle
x# = 0 : y# = 0
angle# = 30
x = x + Cos(angle) * 10
y = y + Sin(angle) * 10
Print "New position: " + x + ", " + y
```
