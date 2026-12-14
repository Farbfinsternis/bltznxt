---
id: command.readdir
kind: command
title: ReadDir
symbol: ReadDir
category: commands/files/files
summary: Opens a folder to list its entries with NextFile.
compat: original
see: [command.nextfile, command.closedir, command.filetype]
aliases: [list directory, dir, scan folder]
---

## Syntax

```blitz
dir = ReadDir(dirname$)
```

## Parameters

| Parameter | Description |
|---|---|
| dirname$ | The folder. Relative paths start at `CurrentDir()`; `/` and `\` both work. |

## Returns

A handle for [NextFile](help:command.nextfile), or 0 if the folder does not exist.

## Differences to Blitz3D

Blitz3D returns a handle for a missing folder too, and `NextFile` on it stops the program. Checking the result for 0 works in BLTZNXT only.

## Example

```blitz
d = ReadDir(CurrentDir())
If d = 0 Then End
Repeat
    name$ = NextFile(d)
    If name = "" Then Exit
    If FileType(name) = 2 Then Print "[" + name + "]" Else Print name
Forever
CloseDir d
```
