---
id: command.readline
kind: command
title: ReadLine
symbol: ReadLine
category: commands/files/streams
summary: Reads one line of text.
compat: original
see: [command.writeline, command.eof, command.readstring]
aliases: [read text line, text file]
---

## Syntax

```blitz
text$ = ReadLine(stream)
```

## Parameters

| Parameter | Description |
|---|---|
| stream | A file from `ReadFile`, `WriteFile` or `OpenFile`, or a TCP stream. |

## Returns

The characters up to the next line end, without it. Line ends can be CR LF (Windows) or LF (Linux); a CR is dropped. At the end of the file an empty string; check [Eof](help:command.eof) to tell an empty line from the end. Characters are read as Windows-1252.

## Example

```blitz
f = WriteFile("example.dat")
WriteLine f, "first" : WriteLine f, "" : WriteLine f, "third"
CloseFile f
f = ReadFile("example.dat")
n = 0
While Not Eof(f)
    n = n + 1
    Print n + ": " + ReadLine(f)
Wend
CloseFile f
DeleteFile "example.dat"
```
