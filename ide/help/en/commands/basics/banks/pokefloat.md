---
id: command.pokefloat
kind: command
title: PokeFloat
symbol: PokeFloat
category: commands/basics/banks
summary: Writes a float into four bytes of a bank.
compat: original
see: [command.peekfloat, command.pokeint]
aliases: [write float, single]
---

## Syntax

```blitz
PokeFloat handle, offset, val#
```

## Parameters

| Parameter | Description |
|---|---|
| handle | A bank from [CreateBank](help:command.createbank). |
| offset | Position of the first of the four bytes, from 0 to `BankSize(bank) - 4`. |
| val# | Any float. It is stored in the 32-bit IEEE format. |

## Returns

Nothing.

## Errors

An offset outside the bank, or a handle that is not a bank, stops the program with a runtime error.

## Example

```blitz
; A position x, y, z as three floats
pos = CreateBank(12)
PokeFloat pos, 0, 1.5
PokeFloat pos, 4, -2.25
PokeFloat pos, 8, 10
Print PeekFloat(pos, 0) + ", " + PeekFloat(pos, 4) + ", " + PeekFloat(pos, 8)
FreeBank pos
```
