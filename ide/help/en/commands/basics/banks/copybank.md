---
id: command.copybank
kind: command
title: CopyBank
symbol: CopyBank
category: commands/basics/banks
summary: Copies a range of bytes from one bank to another, or within the same bank.
compat: original
see: [command.createbank, command.resizebank]
aliases: [memcpy, copy memory]
---

## Syntax

```blitz
CopyBank src, srcOffset, dst, dstOffset, count
```

## Parameters

| Parameter | Description |
|---|---|
| src | Bank to copy from. |
| srcOffset | Offset of the first byte to copy. |
| dst | Bank to copy to; may be the same as `src`. |
| dstOffset | Offset in `dst` where the copy starts. |
| count | Number of bytes. 0 or less copies nothing. |

## Returns

Nothing. Ranges that overlap inside the same bank are copied correctly, as if through a temporary buffer.

## Errors

A handle that is not a bank, or a range that does not fit into one of the banks, stops the program with a runtime error.

## Example

```blitz
bank = CreateBank(6)
For i = 0 To 5
    PokeByte bank, i, i
Next
; Move bytes 0 to 3 two places to the right
CopyBank bank, 0, bank, 2, 4
For i = 0 To 5
    Write PeekByte(bank, i) + " "
Next
Print            ; 0 1 0 1 2 3
FreeBank bank
```
