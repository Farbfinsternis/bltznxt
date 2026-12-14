---
id: command.peekfloat
kind: command
title: PeekFloat
symbol: PeekFloat
category: commands/basics/banks
summary: Reads a float from four bytes of a bank.
compat: original
see: [command.pokefloat, command.peekint]
aliases: [read float, single]
---

## Syntax

```blitz
value# = PeekFloat(handle, offset)
```

## Parameters

| Parameter | Description |
|---|---|
| handle | A bank from [CreateBank](help:command.createbank). |
| offset | Position of the first of the four bytes, from 0 to `BankSize(bank) - 4`. |

## Returns

The float stored at `offset` in the 32-bit IEEE format.

## Errors

An offset outside the bank, or a handle that is not a bank, stops the program with a runtime error.

## Example

```blitz
bank = CreateBank(4)
PokeFloat bank, 0, 3.75
Print PeekFloat(bank, 0)
Print "As integer bits: $" + Hex(PeekInt(bank, 0))
FreeBank bank
```
