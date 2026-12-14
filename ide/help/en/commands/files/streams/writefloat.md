---
id: command.writefloat
kind: command
title: WriteFloat
symbol: WriteFloat
category: commands/files/streams
summary: Writes a 32-bit floating point number.
compat: original
see: [command.readfloat]
aliases: [write float, write single]
---

## Syntax

```blitz
WriteFloat stream, float#
```

## Parameters

| Parameter | Description |
|---|---|
| stream | A file from `ReadFile`, `WriteFile` or `OpenFile`, or a TCP stream. |
| float# | The value, written as four bytes in IEEE single precision. |

## Returns

Nothing.

## Example

```blitz
f = WriteFile("example.dat")
WriteFloat f, 0.5
CloseFile f
Print FileSize("example.dat")   ; 4
DeleteFile "example.dat"
```
