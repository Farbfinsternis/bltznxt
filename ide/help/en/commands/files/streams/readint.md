---
id: command.readint
kind: command
title: ReadInt
symbol: ReadInt
category: commands/files/streams
summary: Reads a 32-bit integer.
compat: original
see: [command.writeint, command.readfloat]
aliases: [read integer, read 32 bit]
---

## Syntax

```blitz
value = ReadInt(stream)
```

## Parameters

| Parameter | Description |
|---|---|
| stream | A file from `ReadFile`, `WriteFile` or `OpenFile`, or a TCP stream. |

## Returns

The integer (four bytes, low byte first); 0 at the end of the file.

## Example

```blitz
f = WriteFile("example.dat")
WriteInt f, -123456
CloseFile f
f = ReadFile("example.dat")
Print ReadInt(f)
CloseFile f
DeleteFile "example.dat"
```
