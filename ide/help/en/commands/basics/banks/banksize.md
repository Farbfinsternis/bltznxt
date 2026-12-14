---
id: command.banksize
kind: command
title: BankSize
symbol: BankSize
category: commands/basics/banks
summary: Returns the size of a bank in bytes.
compat: original
see: [command.createbank, command.resizebank]
aliases: [bank length]
---

## Syntax

```blitz
size = BankSize(handle)
```

## Parameters

| Parameter | Description |
|---|---|
| handle | A bank from [CreateBank](help:command.createbank). |

## Returns

The size in bytes. The last valid offset for [PokeByte](help:command.pokebyte) is `BankSize(bank) - 1`, for [PokeInt](help:command.pokeint) it is `BankSize(bank) - 4`.

## Example

```blitz
bank = CreateBank(16)
Print "Room for " + (BankSize(bank) / 4) + " integers"
FreeBank bank
```
