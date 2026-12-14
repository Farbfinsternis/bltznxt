---
id: command.closefile
kind: command
title: CloseFile
symbol: CloseFile
category: commands/files/files
summary: Closes a file.
compat: original
see: [command.readfile, command.writefile, command.openfile]
aliases: [close stream, flush]
---

## Syntax

```blitz
CloseFile file_stream
```

## Parameters

| Parameter | Description |
|---|---|
| file_stream | A file from `ReadFile`, `WriteFile` or `OpenFile`. |

## Returns

Nothing. Everything written is in the file afterwards. Files still open are closed when the program ends.

## Example

```blitz
f = WriteFile("example.dat")
WriteLine f, "done"
CloseFile f
DeleteFile "example.dat"
```
