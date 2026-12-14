---
id: command.freebank
kind: command
title: FreeBank
symbol: FreeBank
category: commands/basics/banks
summary: Deletes a bank and releases its memory.
compat: original
see: [command.createbank]
aliases: [delete bank, free memory]
---

## Syntax

```blitz
FreeBank handle
```

## Parameters

| Parameter | Description |
|---|---|
| handle | A bank from [CreateBank](help:command.createbank). Do not use it afterwards. |

## Returns

Nothing. Banks that are still there when the program ends are freed automatically.

## Example

```blitz
temp = CreateBank(1024)
PokeByte temp, 0, 255
Print "First byte: " + PeekByte(temp, 0)
FreeBank temp
```
