---
id: command.rand
kind: command
title: Rand
symbol: Rand
category: commands/basics/math
summary: Returns a random whole number between two values, both included.
compat: original
see: [command.rnd, command.seedrnd, command.rndseed]
aliases: [random, random integer, dice]
---

## Syntax

```blitz
value = Rand(from[, to])
```

## Parameters

| Parameter | Description |
|---|---|
| from | One end of the range. With only one parameter, the range is from 1 to this value. |
| to | Other end of the range. Default 1. |

## Returns

A random integer from the range, both ends included. The order of the two values does not matter: `Rand(10, 1)` works like `Rand(1, 10)`.

Without [SeedRnd](help:command.seedrnd) a program gets the same numbers on every start.

## Example

```blitz
SeedRnd MilliSecs()
; Roll two dice
a = Rand(6)
b = Rand(6)
Print "You rolled " + a + " and " + b + ": " + (a + b)
```
