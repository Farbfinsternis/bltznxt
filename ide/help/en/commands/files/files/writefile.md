---
id: command.writefile
kind: command
title: WriteFile
symbol: WriteFile
category: commands/files/files
summary: Creates a file for writing; an existing file is emptied.
compat: original
see: [command.readfile, command.openfile, command.closefile, command.writeline]
aliases: [create file, save data, write text file]
---

## Syntax

```blitz
stream = WriteFile(filename$)
```

## Parameters

| Parameter | Description |
|---|---|
| filename$ | The file. Relative paths start at `CurrentDir()`; `/` and `\` both work. The folder must exist. |

## Returns

The stream, or 0 if the file cannot be created. An existing file is overwritten from the start and loses its old content.

## Example

```blitz
f = WriteFile("example.dat")
WriteLine f, "Highscore"
WriteInt f, 12500
CloseFile f
Print FileSize("example.dat") + " bytes written"
DeleteFile "example.dat"
```
