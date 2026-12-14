---
id: command.filepos
kind: command
title: FilePos
symbol: FilePos
category: commands/files/files
summary: Returns the current position in a file.
compat: original
see: [command.seekfile, command.filesize]
aliases: [tell, offset, file pointer]
---

## Syntax

```blitz
pos = FilePos(file_stream)
```

## Parameters

| Parameter | Description |
|---|---|
| file_stream | A file from `ReadFile`, `WriteFile` or `OpenFile`. |

## Returns

The byte position, counted from 0 at the start of the file.

## Example

```blitz
f = WriteFile("example.dat")
WriteLine f, "AB"
Print FilePos(f)    ; 4: two letters and CR LF
CloseFile f
DeleteFile "example.dat"
```
