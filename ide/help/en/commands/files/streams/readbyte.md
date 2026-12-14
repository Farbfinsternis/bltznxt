---
id: command.readbyte
kind: command
title: ReadByte
symbol: ReadByte
category: commands/files/streams
summary: Reads one byte.
compat: original
see: [command.writebyte, command.readshort]
aliases: [read 8 bit, read unsigned byte]
---

## Syntax

```blitz
value = ReadByte(stream)
```

## Parameters

| Parameter | Description |
|---|---|
| stream | A file from `ReadFile`, `WriteFile` or `OpenFile`, or a TCP stream. |

## Returns

The byte, 0 to 255; 0 at the end of the file.

## Example

```blitz
f = WriteFile("example.dat")
WriteByte f, 200 : WriteByte f, -1
CloseFile f
f = ReadFile("example.dat")
Print ReadByte(f) + " " + ReadByte(f)   ; 200 255
CloseFile f
DeleteFile "example.dat"
```
