---
id: command.seekfile
kind: command
title: SeekFile
symbol: SeekFile
category: commands/files/files
summary: Moves to a byte position in a file.
compat: original
see: [command.filepos, command.openfile]
aliases: [seek, jump, file pointer]
---

## Syntax

```blitz
pos = SeekFile(file_stream, pos)
```

## Parameters

| Parameter | Description |
|---|---|
| file_stream | A file from `ReadFile`, `WriteFile` or `OpenFile`. |
| pos | The new position, counted from 0 at the start of the file. |

## Returns

The position reached. Positions past the end are allowed; writing there makes the file longer.

## Example

```blitz
f = WriteFile("example.dat")
For i = 1 To 10 : WriteInt f, i * i : Next
CloseFile f
f = ReadFile("example.dat")
SeekFile f, 4 * 6      ; the seventh number
Print ReadInt(f)
CloseFile f
DeleteFile "example.dat"
```
