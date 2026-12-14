---
id: command.writebyte
kind: command
title: WriteByte
symbol: WriteByte
category: commands/files/streams
summary: Writes one byte.
compat: original
see: [command.readbyte]
aliases: [write 8 bit]
---

## Syntax

```blitz
WriteByte stream, byte
```

## Parameters

| Parameter | Description |
|---|---|
| stream | A file from `ReadFile`, `WriteFile` or `OpenFile`, or a TCP stream. |
| byte | The value; only the lowest 8 bits are written, so 300 becomes 44 and -1 becomes 255. |

## Returns

Nothing.

## Example

```blitz
f = WriteFile("example.dat")
For i = 0 To 255 : WriteByte f, i : Next
CloseFile f
Print FileSize("example.dat")
DeleteFile "example.dat"
```
