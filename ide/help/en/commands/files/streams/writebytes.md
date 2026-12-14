---
id: command.writebytes
kind: command
title: WriteBytes
symbol: WriteBytes
category: commands/files/streams
summary: Writes bytes from a bank to a stream.
compat: original
see: [command.readbytes, command.createbank]
aliases: [write block, save binary]
---

## Syntax

```blitz
count = WriteBytes(bank, file, offset, count)
```

## Parameters

| Parameter | Description |
|---|---|
| bank | The bank with the data. |
| file | A file or TCP stream. |
| offset | Where in the bank the bytes start. |
| count | How many bytes to write. |

## Returns

The number of bytes written.

## Example

```blitz
bank = CreateBank(8)
PokeInt bank, 0, 1 : PokeInt bank, 4, 2
f = WriteFile("example.dat")
Print WriteBytes(bank, f, 0, 8) + " bytes written"
CloseFile f
FreeBank bank
DeleteFile "example.dat"
```
