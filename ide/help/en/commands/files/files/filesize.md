---
id: command.filesize
kind: command
title: FileSize
symbol: FileSize
category: commands/files/files
summary: Returns the size of a file in bytes.
compat: original
see: [command.filetype]
aliases: [file length, bytes]
---

## Syntax

```blitz
size = FileSize(file$)
```

## Parameters

| Parameter | Description |
|---|---|
| file$ | The file. Relative paths start at `CurrentDir()`; `/` and `\` both work. |

## Returns

The size in bytes; 0 if the file does not exist or is a folder.

## Example

```blitz
f = WriteFile("example.dat")
WriteLine f, "12345"
CloseFile f
Print FileSize("example.dat") + " bytes"   ; 7: five digits and CR LF
Print FileSize("missing.dat")
DeleteFile "example.dat"
```
