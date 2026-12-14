---
id: command.max
kind: command
title: Max
symbol: Max
category: commands/basics/math
summary: Returns the larger of two values.
compat: new
since: 0.11.0
see: [command.min]
aliases: [maximum, larger, clamp]
---

## Syntax

```blitz
value = Max(a, b)
```

## Parameters

| Parameter | Description |
|---|---|
| a | First value: integer, float or string. |
| b | Second value of the same kind. |

## Returns

The larger value. Two integers give an integer; if one of the two is a float, the result is a float (`Max(1, 2.5)` is 2.5). Two strings are compared like with `>`, so `Max("pear", "apple")` is `"pear"`. If both are equal, the result is `a`.

## Differences to Blitz3D

Blitz3D has no `Max`. A program that defines its own function `Max` keeps using its own function.

Before BLTZNXT 0.11.0 an integer and a float together (`Max(1, 2.5)`) did not compile.

## Example

```blitz
; Keep a value inside a range
health = 130
health = Min(Max(health, 0), 100)
Print "Health: " + health
```
