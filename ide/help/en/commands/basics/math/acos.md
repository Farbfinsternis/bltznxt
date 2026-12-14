---
id: command.acos
kind: command
title: ACos
symbol: ACos
category: commands/basics/math
summary: Returns the angle in degrees whose cosine is the given value (arc cosine).
compat: original
see: [command.cos, command.asin, command.atan]
aliases: [arccos, arc cosine, inverse cosine]
---

## Syntax

```blitz
deg# = ACos(x#)
```

## Parameters

| Parameter | Description |
|---|---|
| x# | A value from -1.0 to 1.0. |

## Returns

An angle from 0 to 180 degrees. Outside -1.0 to 1.0 the result is `NaN` (not a number).

## Example

```blitz
; Angle between two direction vectors of length 1
ax# = 1 : ay# = 0
bx# = Sqr(0.5) : by# = Sqr(0.5)
Print "Angle: " + ACos(ax * bx + ay * by) + " degrees"
```
