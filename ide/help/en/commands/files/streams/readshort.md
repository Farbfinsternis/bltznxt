---
id: command.readshort
kind: command
title: ReadShort
symbol: ReadShort
category: commands/files/streams
summary: Reads a 16-bit number.
compat: original
see: [command.writeshort, command.readint]
aliases: [read word, read 16 bit]
---

## Syntax

```blitz
value = ReadShort(stream)
```

## Parameters

| Parameter | Description |
|---|---|
| stream | A file from `ReadFile`, `WriteFile` or `OpenFile`, or a TCP stream. |

## Returns

The number, 0 to 65535 (two bytes, low byte first); 0 at the end of the file.

## Example

```blitz
f = WriteFile("example.dat")
WriteShort f, -1
CloseFile f
f = ReadFile("example.dat")
Print ReadShort(f)   ; 65535
CloseFile f
DeleteFile "example.dat"
```
