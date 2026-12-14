---
id: command.copyfile
kind: command
title: CopyFile
symbol: CopyFile
category: commands/files/files
summary: Copies a file.
compat: original
see: [command.deletefile]
aliases: [duplicate file, backup]
---

## Syntax

```blitz
CopyFile file$, to$
```

## Parameters

| Parameter | Description |
|---|---|
| file$ | The file to copy. |
| to$ | The name of the copy; an existing file is overwritten. |

## Returns

Nothing. If the copy fails, for example because the source is missing, a line on the error output says why.

## Example

```blitz
f = WriteFile("example.dat")
WriteLine f, "data"
CloseFile f
CopyFile "example.dat", "example.bak"
Print FileType("example.bak")
DeleteFile "example.dat" : DeleteFile "example.bak"
```
