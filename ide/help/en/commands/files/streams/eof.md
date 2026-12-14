---
id: command.eof
kind: command
title: Eof
symbol: Eof
category: commands/files/streams
summary: Returns whether the end of a file or stream is reached.
compat: original
since: 0.11.0
see: [command.readline, command.readavail, command.readfile]
aliases: [end of file, more data]
---

## Syntax

```blitz
end = Eof(stream)
```

## Parameters

| Parameter | Description |
|---|---|
| stream | A file from `ReadFile`, `WriteFile` or `OpenFile`, or a TCP stream. |

## Returns

For a file: 1 at the end, otherwise 0; also 1 right after writing at the end. For a TCP stream: 1 when the other side closed the connection, -1 on an error, otherwise 0.

## Example

```blitz
f = WriteFile("example.dat")
WriteLine f, "one" : WriteLine f, "two"
CloseFile f
f = ReadFile("example.dat")
While Not Eof(f)
    Print ReadLine(f)
Wend
CloseFile f
DeleteFile "example.dat"
```
