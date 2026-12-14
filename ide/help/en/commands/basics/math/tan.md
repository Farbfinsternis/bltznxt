---
id: command.tan
kind: command
title: Tan
symbol: Tan
category: commands/basics/math
summary: Returns the tangent of an angle given in degrees.
compat: original
see: [command.sin, command.cos, command.atan]
aliases: [tangent, trigonometry]
---

## Syntax

```blitz
value# = Tan(deg#)
```

## Parameters

| Parameter | Description |
|---|---|
| deg# | Angle in degrees. |

## Returns

The tangent of the angle. Near 90 and 270 degrees the value grows very large.

## Example

```blitz
; Height of a tree from the distance and the angle to its top
distance# = 20
angle# = 35
Print "The tree is " + (distance * Tan(angle)) + " metres high"
```
