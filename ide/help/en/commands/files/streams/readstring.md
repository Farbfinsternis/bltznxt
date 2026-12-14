---
id: command.readstring
kind: command
title: ReadString
symbol: ReadString
category: commands/files/streams
summary: Reads a string written with WriteString.
compat: original
see: [command.writestring, command.readline]
aliases: [read text, length prefixed string]
---

## Syntax

```blitz
text$ = ReadString(stream)
```

## Parameters

| Parameter | Description |
|---|---|
| stream | A file from `ReadFile`, `WriteFile` or `OpenFile`, or a TCP stream. |

## Returns

The string: first a 32-bit length, then that many characters. An empty string at the end of the file. For text files with lines use [ReadLine](help:command.readline).

## Example

```blitz
f = WriteFile("example.dat")
WriteString f, "Player One"
WriteInt f, 3
CloseFile f
f = ReadFile("example.dat")
Print ReadString(f) + ", level " + ReadInt(f)
CloseFile f
DeleteFile "example.dat"
```
