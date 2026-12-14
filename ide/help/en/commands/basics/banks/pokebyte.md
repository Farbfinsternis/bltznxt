---
id: command.pokebyte
kind: command
title: PokeByte
symbol: PokeByte
category: commands/basics/banks
summary: Writes one byte (0 to 255) into a bank.
compat: original
see: [command.peekbyte, command.pokeshort, command.pokeint, command.pokefloat]
aliases: [write byte, poke]
---

## Syntax

```blitz
PokeByte handle, offset, val
```

## Parameters

| Parameter | Description |
|---|---|
| handle | A bank from [CreateBank](help:command.createbank). |
| offset | Position in bytes, from 0 to `BankSize(bank) - 1`. |
| val | The value. Only the lowest 8 bits are stored, so 300 becomes 44 and -1 becomes 255. |

## Returns

Nothing.

## Errors

An offset outside the bank, or a handle that is not a bank, stops the program with a runtime error.

## Example

```blitz
; A 4 x 4 map with one byte per tile
map = CreateBank(16)
PokeByte map, 2 * 4 + 1, 7      ; tile 7 at column 1, row 2
For y = 0 To 3
    For x = 0 To 3
        Write PeekByte(map, y * 4 + x) + " "
    Next
    Print
Next
FreeBank map
```
