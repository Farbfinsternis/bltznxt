---
id: command.resizebank
kind: command
title: ResizeBank
symbol: ResizeBank
category: commands/basics/banks
summary: Changes the size of a bank and keeps its contents.
compat: original
see: [command.createbank, command.banksize, command.copybank]
aliases: [grow, shrink, realloc]
---

## Syntax

```blitz
ResizeBank handle, newsize
```

## Parameters

| Parameter | Description |
|---|---|
| handle | A bank from [CreateBank](help:command.createbank). |
| newsize | The new size in bytes. |

## Returns

Nothing. The bytes up to the smaller of the old and new size stay as they were. New bytes are 0; when the bank shrinks, the bytes at the end are gone.

## Errors

A negative `newsize` ends the program.

## Example

```blitz
; A list that grows by one integer at a time
list = CreateBank()
For i = 1 To 5
    ResizeBank list, BankSize(list) + 4
    PokeInt list, BankSize(list) - 4, i * i
Next
For offset = 0 To BankSize(list) - 4 Step 4
    Write PeekInt(list, offset) + " "
Next
Print
FreeBank list
```
