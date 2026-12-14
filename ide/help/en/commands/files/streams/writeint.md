---
id: command.writeint
kind: command
title: WriteInt
symbol: WriteInt
category: commands/files/streams
summary: Writes a 32-bit integer.
compat: original
see: [command.readint]
aliases: [write integer, write 32 bit]
---

## Syntax

```blitz
WriteInt stream, int
```

## Parameters

| Parameter | Description |
|---|---|
| stream | A file from `ReadFile`, `WriteFile` or `OpenFile`, or a TCP stream. |
| int | The value, written as four bytes, low byte first. |

## Returns

Nothing.

## Example

```blitz
f = WriteFile("example.dat")
WriteInt f, 42
CloseFile f
Print FileSize("example.dat")   ; 4
DeleteFile "example.dat"
```
