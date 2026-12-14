---
id: command.writeline
kind: command
title: WriteLine
symbol: WriteLine
category: commands/files/streams
summary: Writes a line of text.
compat: original
see: [command.readline, command.writestring]
aliases: [write text line, text file, log]
---

## Syntax

```blitz
WriteLine stream, string$
```

## Parameters

| Parameter | Description |
|---|---|
| stream | A file from `ReadFile`, `WriteFile` or `OpenFile`, or a TCP stream. |
| string$ | The text. |

## Returns

Nothing. The text is followed by CR LF, on Linux as well, as in Blitz3D.

## Example

```blitz
f = WriteFile("example.dat")
WriteLine f, "Score: " + 1200
CloseFile f
f = ReadFile("example.dat") : Print ReadLine(f) : CloseFile f
DeleteFile "example.dat"
```
