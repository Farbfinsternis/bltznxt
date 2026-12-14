---
id: command.writeshort
kind: command
title: WriteShort
symbol: WriteShort
category: commands/files/streams
summary: Writes a 16-bit number.
compat: original
see: [command.readshort]
aliases: [write word, write 16 bit]
---

## Syntax

```blitz
WriteShort stream, short
```

## Parameters

| Parameter | Description |
|---|---|
| stream | A file from `ReadFile`, `WriteFile` or `OpenFile`, or a TCP stream. |
| short | The value; the lowest 16 bits are written, low byte first. |

## Returns

Nothing.

## Example

```blitz
f = WriteFile("example.dat")
WriteShort f, 1000
CloseFile f
Print FileSize("example.dat")   ; 2
DeleteFile "example.dat"
```
