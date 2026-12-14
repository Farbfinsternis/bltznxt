---
id: command.deletefile
kind: command
title: DeleteFile
symbol: DeleteFile
category: commands/files/files
summary: Deletes a file.
compat: original
see: [command.deletedir, command.copyfile]
aliases: [remove file, erase]
---

## Syntax

```blitz
DeleteFile file$
```

## Parameters

| Parameter | Description |
|---|---|
| file$ | The file. Relative paths start at `CurrentDir()`; `/` and `\` both work. |

## Returns

Nothing. The file is deleted for good, not moved to the recycle bin.

## Example

```blitz
f = WriteFile("example.dat")
CloseFile f
DeleteFile "example.dat"
Print FileType("example.dat")
```
