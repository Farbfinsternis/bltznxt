---
id: command.writestring
kind: command
title: WriteString
symbol: WriteString
category: commands/files/streams
summary: Writes a string with its length in front.
compat: original
see: [command.readstring, command.writeline]
aliases: [write text, save string]
---

## Syntax

```blitz
WriteString stream, string$
```

## Parameters

| Parameter | Description |
|---|---|
| stream | A file from `ReadFile`, `WriteFile` or `OpenFile`, or a TCP stream. |
| string$ | The text. |

## Returns

Nothing. First the length as a 32-bit integer, then the characters, without a line end. [ReadString](help:command.readstring) reads it back exactly, even with line breaks inside.

## Example

```blitz
f = WriteFile("example.dat")
WriteString f, "Hello"
CloseFile f
Print FileSize("example.dat")   ; 4 + 5
DeleteFile "example.dat"
```
