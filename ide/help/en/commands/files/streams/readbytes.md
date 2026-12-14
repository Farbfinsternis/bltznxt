---
id: command.readbytes
kind: command
title: ReadBytes
symbol: ReadBytes
category: commands/files/streams
summary: Reads bytes from a stream into a bank.
compat: original
see: [command.writebytes, command.createbank]
aliases: [read block, load binary]
---

## Syntax

```blitz
count = ReadBytes(bank, file, offset, count)
```

## Parameters

| Parameter | Description |
|---|---|
| bank | The bank to fill. |
| file | A file or TCP stream. |
| offset | Where in the bank the bytes go. |
| count | How many bytes to read. |

## Returns

The number of bytes read; less than `count` at the end of the file.

## Example

```blitz
f = WriteFile("example.dat")
For i = 1 To 16 : WriteByte f, i : Next
CloseFile f
bank = CreateBank(16)
f = ReadFile("example.dat")
Print ReadBytes(bank, f, 0, 16) + " bytes, last " + PeekByte(bank, 15)
CloseFile f
FreeBank bank
DeleteFile "example.dat"
```
