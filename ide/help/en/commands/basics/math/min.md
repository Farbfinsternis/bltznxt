---
id: command.min
kind: command
title: Min
symbol: Min
category: commands/basics/math
summary: Returns the smaller of two values.
compat: new
since: 0.11.0
see: [command.max]
aliases: [minimum, smaller, clamp]
---

## Syntax

```blitz
value = Min(a, b)
```

## Parameters

| Parameter | Description |
|---|---|
| a | First value: integer, float or string. |
| b | Second value of the same kind. |

## Returns

The smaller value. Two integers give an integer; if one of the two is a float, the result is a float (`Min(1, 2.5)` is 1.0). Two strings are compared like with `<`. If both are equal, the result is `a`.

## Differences to Blitz3D

Blitz3D has no `Min`. A program that defines its own function `Min` keeps using its own function.

Before BLTZNXT 0.11.0 an integer and a float together (`Min(1, 2.5)`) did not compile.

## Example

```blitz
; Never move faster than the top speed
speed# = 0
For frame = 1 To 10
    speed = Min(speed + 1.5, 8)
Next
Print "Speed: " + speed
```
