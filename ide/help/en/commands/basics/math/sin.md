---
id: command.sin
kind: command
title: Sin
symbol: Sin
category: commands/basics/math
summary: Returns the sine of an angle given in degrees.
compat: original
see: [command.cos, command.tan, command.asin]
aliases: [sine, trigonometry]
---

## Syntax

```blitz
value# = Sin(deg#)
```

## Parameters

| Parameter | Description |
|---|---|
| deg# | Angle in degrees. Any value; 360 is a full turn. |

## Returns

The sine of the angle, from -1.0 to 1.0.

> **Note:** Like Blitz3D, the result keeps more precision than a float variable until it is stored. `Sin(30) = 0.5` is therefore false. Compare with a tolerance, for example `Abs(Sin(a) - 0.5) < 0.0001`.

## Example

```blitz
For angle = 0 To 90 Step 30
    Print "Sin(" + angle + ") = " + Sin(angle)
Next
```
