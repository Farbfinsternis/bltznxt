---
id: command.openfile
kind: command
title: OpenFile
symbol: OpenFile
category: commands/files/files
summary: Opens an existing file for reading and writing.
compat: original
see: [command.readfile, command.writefile, command.seekfile]
aliases: [update file, read write, modify]
---

## Syntax

```blitz
stream = OpenFile(filename$)
```

## Parameters

| Parameter | Description |
|---|---|
| filename$ | The file. Relative paths start at `CurrentDir()`; `/` and `\` both work. |

## Returns

The stream at the first byte, or 0 if the file does not exist. Writing replaces bytes at the current position and can make the file longer; nothing is inserted. Use [SeekFile](help:command.seekfile) to move.

## Example

```blitz
f = WriteFile("example.dat")
WriteInt f, 100 : WriteInt f, 200
CloseFile f
f = OpenFile("example.dat")
SeekFile f, 4
WriteInt f, 999    ; replace the second number
SeekFile f, 0
Print ReadInt(f) + " " + ReadInt(f)
CloseFile f
DeleteFile "example.dat"
```
