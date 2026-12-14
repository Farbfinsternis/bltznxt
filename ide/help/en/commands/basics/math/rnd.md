---
id: command.rnd
kind: command
title: Rnd
symbol: Rnd
category: commands/basics/math
summary: Returns a random float between two values.
compat: original
see: [command.rand, command.seedrnd, command.rndseed]
aliases: [random, random float]
---

## Syntax

```blitz
value# = Rnd(from#[, to#])
```

## Parameters

| Parameter | Description |
|---|---|
| from# | One end of the range. With only one parameter, the range is from 0 to this value. |
| to# | Other end of the range. Default 0. |

## Returns

A random float between the two values. The ends themselves are never returned. The generator has 65536 steps per range, so `Rnd(0, 1)` changes in steps of about 0.000015.

Without [SeedRnd](help:command.seedrnd) a program gets the same numbers on every start.

## Example

```blitz
SeedRnd MilliSecs()
; Stars at random positions in a 640 x 480 area
For i = 1 To 5
    Print "Star at " + Rnd(640) + ", " + Rnd(480)
Next
Print "Speed: " + Rnd(-2.5, 2.5)
```
