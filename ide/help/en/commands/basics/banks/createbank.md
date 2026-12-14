---
id: command.createbank
kind: command
title: CreateBank
symbol: CreateBank
category: commands/basics/banks
summary: Creates a bank, a block of memory for raw bytes, integers and floats.
compat: original
see: [command.freebank, command.banksize, command.resizebank, command.pokeint, command.peekint]
aliases: [memory, buffer, byte array, allocate]
---

## Syntax

```blitz
bank = CreateBank([size])
```

## Parameters

| Parameter | Description |
|---|---|
| size | Size in bytes. Default 0; [ResizeBank](help:command.resizebank) can change it later. |

## Returns

The handle of the new bank. All bytes are 0.

A bank holds data you address by its offset in bytes, starting at 0: one byte with [PokeByte](help:command.pokebyte), two with [PokeShort](help:command.pokeshort), four with [PokeInt](help:command.pokeint) or [PokeFloat](help:command.pokefloat). Banks are also used to read and write whole blocks of a file or a network stream.

## Errors

A negative `size` ends the program.

## Example

```blitz
; Ten scores in a bank, four bytes each
scores = CreateBank(10 * 4)
For i = 0 To 9
    PokeInt scores, i * 4, (i + 1) * 100
Next
Print "Third score: " + PeekInt(scores, 2 * 4)
Print "Bank size: " + BankSize(scores) + " bytes"
FreeBank scores
```
