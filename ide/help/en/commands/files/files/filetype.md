---
id: command.filetype
kind: command
title: FileType
symbol: FileType
category: commands/files/files
summary: Returns whether a path is a file, a folder or nothing.
compat: original
see: [command.filesize, command.readdir]
aliases: [file exists, is directory, check path]
---

## Syntax

```blitz
type = FileType(file$)
```

## Parameters

| Parameter | Description |
|---|---|
| file$ | The path. Relative paths start at `CurrentDir()`; `/` and `\` both work. |

## Returns

1 for a file, 2 for a folder, 0 if nothing is there.

## Example

```blitz
Select FileType("save")
    Case 0 : Print "Nothing there"
    Case 1 : Print "A file"
    Case 2 : Print "A folder"
End Select
```
