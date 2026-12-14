---
id: command.readfile
kind: command
title: ReadFile
symbol: ReadFile
category: commands/files/files
summary: Opens a file for reading.
compat: original
see: [command.writefile, command.openfile, command.closefile, command.readline, command.eof]
aliases: [open file, load data, read text file]
---

## Syntax

```blitz
stream = ReadFile(filename$)
```

## Parameters

| Parameter | Description |
|---|---|
| filename$ | The file. Relative paths start at `CurrentDir()`; `/` and `\` both work. |

## Returns

The stream, starting at the first byte, or 0 if the file does not exist or cannot be opened. Checking for 0 is the usual way to find out whether a file exists; nothing is reported. Close it with [CloseFile](help:command.closefile).

## Example

```blitz
f = ReadFile("settings.txt")
If f = 0 Then Print "No settings.txt" : End
While Not Eof(f)
    Print ReadLine(f)
Wend
CloseFile f
```
