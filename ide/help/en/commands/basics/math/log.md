---
id: command.log
kind: command
title: Log
symbol: Log
category: commands/basics/math
summary: Returns the natural logarithm (base e) of a number.
compat: original
see: [command.log10, command.exp]
aliases: [logarithm, ln, natural logarithm]
---

## Syntax

```blitz
value# = Log(x#)
```

## Parameters

| Parameter | Description |
|---|---|
| x# | A number greater than 0. |

## Returns

The natural logarithm of `x#`. `Log(0)` is `-Infinity`, a negative number gives `NaN` (not a number). For the logarithm to base 10 use [Log10](help:command.log10); for any other base divide: `Log(x) / Log(base)`.

## Example

```blitz
; How many times must 1 be doubled to reach 1000?
Print Log(1000) / Log(2)
```
