---
id: command.readfloat
kind: command
title: ReadFloat
symbol: ReadFloat
category: commands/files/streams
summary: Reads a 32-bit floating point number.
compat: original
see: [command.writefloat, command.readint]
aliases: [read float, read single]
---

## Syntax

```blitz
value# = ReadFloat(stream)
```

## Parameters

| Parameter | Description |
|---|---|
| stream | A file from `ReadFile`, `WriteFile` or `OpenFile`, or a TCP stream. |

## Returns

The number (four bytes, IEEE single precision); 0 at the end of the file.

## Example

```blitz
f = WriteFile("example.dat")
WriteFloat f, 3.25
CloseFile f
f = ReadFile("example.dat")
Print ReadFloat(f)
CloseFile f
DeleteFile "example.dat"
```
