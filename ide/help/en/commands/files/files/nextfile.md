---
id: command.nextfile
kind: command
title: NextFile
symbol: NextFile
category: commands/files/files
summary: Returns the next entry of a folder opened with ReadDir.
compat: original
see: [command.readdir, command.closedir]
aliases: [directory entry, list files]
---

## Syntax

```blitz
name$ = NextFile(dir)
```

## Parameters

| Parameter | Description |
|---|---|
| dir | A handle from `ReadDir`. |

## Returns

The name of the next file or folder, without the path; an empty string when there are no more. As in Blitz3D, `.` and `..` come first in every folder except the root of a drive. The order is the one Windows reports, not sorted.

## Example

```blitz
d = ReadDir(".")
n = 0
While NextFile(d) <> "" : n = n + 1 : Wend
CloseDir d
Print n + " entries"
```
