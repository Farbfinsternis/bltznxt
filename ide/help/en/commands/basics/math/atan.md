---
id: command.atan
kind: command
title: ATan
symbol: ATan
category: commands/basics/math
summary: Returns the angle in degrees whose tangent is the given value (arc tangent).
compat: original
see: [command.atan2, command.tan, command.asin]
aliases: [arctan, arc tangent, inverse tangent]
---

## Syntax

```blitz
deg# = ATan(x#)
```

## Parameters

| Parameter | Description |
|---|---|
| x# | Any value. |

## Returns

An angle between -90 and 90 degrees. To get a direction in all four quadrants, use [ATan2](help:command.atan2).

## Example

```blitz
Print ATan(1)       ; 45 degrees
Print ATan(-1)      ; -45 degrees
```
