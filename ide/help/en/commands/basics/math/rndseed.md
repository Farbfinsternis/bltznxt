---
id: command.rndseed
kind: command
title: RndSeed
symbol: RndSeed
category: commands/basics/math
summary: Returns the current state of the random number generator.
compat: original
see: [command.seedrnd, command.rnd, command.rand]
aliases: [random seed, random state]
---

## Syntax

```blitz
state = RndSeed()
```

## Returns

The current state of the generator. It changes with every [Rnd](help:command.rnd) and [Rand](help:command.rand). Passing it to [SeedRnd](help:command.seedrnd) later continues the sequence from exactly this point, for example to save a game and draw the same numbers after loading it.

## Example

```blitz
SeedRnd MilliSecs()
saved = RndSeed()
Print "Next three: " + Rand(10) + " " + Rand(10) + " " + Rand(10)
SeedRnd saved
Print "Again:      " + Rand(10) + " " + Rand(10) + " " + Rand(10)
```
