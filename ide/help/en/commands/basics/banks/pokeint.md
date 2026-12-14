---
id: command.pokeint
kind: command
title: PokeInt
symbol: PokeInt
category: commands/basics/banks
summary: Writes a 32-bit integer into four bytes of a bank.
compat: original
see: [command.peekint, command.pokefloat, command.pokeshort]
aliases: [write int, integer, 32 bit]
---

## Syntax

```blitz
PokeInt handle, offset, val
```

## Parameters

| Parameter | Description |
|---|---|
| handle | A bank from [CreateBank](help:command.createbank). |
| offset | Position of the first of the four bytes, from 0 to `BankSize(bank) - 4`. It does not have to be a multiple of 4. |
| val | Any integer. |

## Returns

Nothing. The lowest byte comes first (little-endian).

## Errors

An offset outside the bank, or a handle that is not a bank, stops the program with a runtime error.

## Example

```blitz
bank = CreateBank(8)
PokeInt bank, 0, -2
PokeInt bank, 4, 2147483647
Print PeekInt(bank, 0)
Print PeekInt(bank, 4)
FreeBank bank
```
