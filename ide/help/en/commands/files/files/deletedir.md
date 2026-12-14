---
id: command.deletedir
kind: command
title: DeleteDir
symbol: DeleteDir
category: commands/files/files
summary: Deletes an empty folder.
compat: original
since: 0.11.0
see: [command.createdir, command.deletefile]
aliases: [remove directory, rmdir]
---

## Syntax

```blitz
DeleteDir dir$
```

## Parameters

| Parameter | Description |
|---|---|
| dir$ | The folder. Relative paths start at `CurrentDir()`; `/` and `\` both work. |

## Returns

Nothing. Only an empty folder is deleted, as in Blitz3D; delete its files with `DeleteFile` first. A folder with content and a file of that name stay. Before 0.11.0 BLTZNXT deleted the folder with everything in it.

## Example

```blitz
CreateDir "temp"
f = WriteFile("temp/a.txt") : CloseFile f
DeleteDir "temp"
Print FileType("temp")    ; 2: not empty
DeleteFile "temp/a.txt"
DeleteDir "temp"
Print FileType("temp")    ; 0
```
