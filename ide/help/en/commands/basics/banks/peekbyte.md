---
id: command.peekbyte
kind: command
title: PeekByte
symbol: PeekByte
category: commands/basics/banks
summary: Reads one byte from a bank, as a value from 0 to 255.
compat: original
see: [command.pokebyte, command.peekshort, command.peekint, command.peekfloat]
aliases: [read byte, peek]
---

## Syntax

```blitz
value = PeekByte(handle, offset)
```

## Parameters

| Parameter | Description |
|---|---|
| handle | A bank from [CreateBank](help:command.createbank). |
| offset | Position in bytes, from 0 to `BankSize(bank) - 1`. |

## Returns

The byte at `offset`, from 0 to 255.

## Errors

An offset outside the bank, or a handle that is not a bank, stops the program with a runtime error.

## Example

```blitz
; The four bytes of an integer, lowest byte first
bank = CreateBank(4)
PokeInt bank, 0, $12345678
For i = 0 To 3
    Print "Byte " + i + ": $" + Right(Hex(PeekByte(bank, i)), 2)
Next
FreeBank bank
```
