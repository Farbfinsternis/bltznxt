---
id: command.peekint
kind: command
title: PeekInt
symbol: PeekInt
category: commands/basics/banks
summary: Reads a 32-bit integer from four bytes of a bank.
compat: original
see: [command.pokeint, command.peekfloat, command.peekshort]
aliases: [read int, integer, 32 bit]
---

## Syntax

```blitz
value = PeekInt(handle, offset)
```

## Parameters

| Parameter | Description |
|---|---|
| handle | A bank from [CreateBank](help:command.createbank). |
| offset | Position of the first of the four bytes, from 0 to `BankSize(bank) - 4`. |

## Returns

The integer, lowest byte first (little-endian); negative values come back negative.

## Errors

An offset outside the bank, or a handle that is not a bank, stops the program with a runtime error.

## Example

```blitz
; Sum of all integers in a bank
bank = CreateBank(5 * 4)
For i = 0 To 4
    PokeInt bank, i * 4, i * 10
Next
sum = 0
For offset = 0 To BankSize(bank) - 4 Step 4
    sum = sum + PeekInt(bank, offset)
Next
Print "Sum: " + sum
FreeBank bank
```
