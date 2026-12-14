---
id: command.pokeshort
kind: command
title: PokeShort
symbol: PokeShort
category: commands/basics/banks
summary: Writes a 16-bit value (0 to 65535) into two bytes of a bank.
compat: original
see: [command.peekshort, command.pokebyte, command.pokeint]
aliases: [write short, word, 16 bit]
---

## Syntax

```blitz
PokeShort handle, offset, val
```

## Parameters

| Parameter | Description |
|---|---|
| handle | A bank from [CreateBank](help:command.createbank). |
| offset | Position of the first of the two bytes, from 0 to `BankSize(bank) - 2`. |
| val | The value. Only the lowest 16 bits are stored, so -1 becomes 65535. |

## Returns

Nothing. The lower byte comes first (little-endian).

## Errors

An offset outside the bank, or a handle that is not a bank, stops the program with a runtime error.

## Example

```blitz
bank = CreateBank(4)
PokeShort bank, 0, 1000
PokeShort bank, 2, -1
Print PeekShort(bank, 0)     ; 1000
Print PeekShort(bank, 2)     ; 65535
FreeBank bank
```
