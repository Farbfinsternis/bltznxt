---
id: command.peekshort
kind: command
title: PeekShort
symbol: PeekShort
category: commands/basics/banks
summary: Reads a 16-bit value from two bytes of a bank, as a value from 0 to 65535.
compat: original
see: [command.pokeshort, command.peekbyte, command.peekint]
aliases: [read short, word, 16 bit]
---

## Syntax

```blitz
value = PeekShort(handle, offset)
```

## Parameters

| Parameter | Description |
|---|---|
| handle | A bank from [CreateBank](help:command.createbank). |
| offset | Position of the first of the two bytes, from 0 to `BankSize(bank) - 2`. |

## Returns

The value from 0 to 65535, lower byte first (little-endian). It is never negative; for a signed value use `If v > 32767 Then v = v - 65536`.

## Errors

An offset outside the bank, or a handle that is not a bank, stops the program with a runtime error.

## Example

```blitz
bank = CreateBank(2)
PokeByte bank, 0, $34
PokeByte bank, 1, $12
Print "$" + Right(Hex(PeekShort(bank, 0)), 4)     ; $1234
FreeBank bank
```
