---
id: command.asin
kind: command
title: ASin
symbol: ASin
category: commands/basics/math
summary: Returns the angle in degrees whose sine is the given value (arc sine).
compat: original
see: [command.sin, command.acos, command.atan]
aliases: [arcsin, arc sine, inverse sine]
---

## Syntax

```blitz
deg# = ASin(x#)
```

## Parameters

| Parameter | Description |
|---|---|
| x# | A value from -1.0 to 1.0. |

## Returns

An angle from -90 to 90 degrees. Outside -1.0 to 1.0 the result is `NaN` (not a number).

## Example

```blitz
Print ASin(0.5)     ; 30 degrees
Print ASin(-1)      ; -90 degrees
```
