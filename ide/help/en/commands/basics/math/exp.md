---
id: command.exp
kind: command
title: Exp
symbol: Exp
category: commands/basics/math
summary: Returns e (about 2.71828) raised to the given power.
compat: original
see: [command.log, command.sqr]
aliases: [exponential, e]
---

## Syntax

```blitz
value# = Exp(x#)
```

## Parameters

| Parameter | Description |
|---|---|
| x# | The power. |

## Returns

e to the power of `x#`. `Exp` is the inverse of [Log](help:command.log). For other bases use the `^` operator, for example `2 ^ 10`.

## Example

```blitz
Print Exp(1)        ; 2.71828
Print Log(Exp(3))   ; 3.0
```
