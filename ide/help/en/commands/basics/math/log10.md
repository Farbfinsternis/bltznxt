---
id: command.log10
kind: command
title: Log10
symbol: Log10
category: commands/basics/math
summary: Returns the logarithm to base 10 of a number.
compat: original
see: [command.log, command.exp]
aliases: [logarithm, decimal logarithm]
---

## Syntax

```blitz
value# = Log10(x#)
```

## Parameters

| Parameter | Description |
|---|---|
| x# | A number greater than 0. |

## Returns

The logarithm to base 10: `Log10(1000)` is 3. `Log10(0)` is `-Infinity`, a negative number gives `NaN`.

## Example

```blitz
; Number of digits of a positive whole number
n = 12345
digits = Floor(Log10(n)) + 1
Print n + " has " + digits + " digits"
```
