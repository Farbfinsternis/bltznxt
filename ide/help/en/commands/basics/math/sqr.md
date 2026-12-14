---
id: command.sqr
kind: command
title: Sqr
symbol: Sqr
category: commands/basics/math
summary: Returns the square root of a number.
compat: original
see: [command.exp, command.log]
aliases: [square root, sqrt, distance]
---

## Syntax

```blitz
value# = Sqr(x#)
```

## Parameters

| Parameter | Description |
|---|---|
| x# | A number of 0 or more. |

## Returns

The square root of `x#`. For a negative number the result is `NaN` (not a number).

## Example

```blitz
; Distance between two points
x1# = 10 : y1# = 20
x2# = 40 : y2# = 60
dx# = x2 - x1
dy# = y2 - y1
Print "Distance: " + Sqr(dx * dx + dy * dy)
```
