---
id: command.seedrnd
kind: command
title: SeedRnd
symbol: SeedRnd
category: commands/basics/math
summary: Sets the starting value of the random number generator.
compat: original
see: [command.rndseed, command.rnd, command.rand]
aliases: [random seed, randomize]
---

## Syntax

```blitz
SeedRnd seed
```

## Parameters

| Parameter | Description |
|---|---|
| seed | Any integer. The same seed gives the same sequence of numbers from [Rnd](help:command.rnd) and [Rand](help:command.rand). Only the lower 31 bits count, and 0 works like 1. |

## Returns

Nothing.

Without `SeedRnd` every start of a program draws the same numbers. `SeedRnd MilliSecs()` at the start gives different numbers each time. A fixed seed is useful for a level generator: the same seed builds the same level again.

## Example

```blitz
; The same seed repeats the same numbers
SeedRnd 42
Print Rand(100) + " " + Rand(100) + " " + Rand(100)
SeedRnd 42
Print Rand(100) + " " + Rand(100) + " " + Rand(100)
```
