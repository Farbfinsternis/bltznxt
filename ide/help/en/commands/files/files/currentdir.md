---
id: command.currentdir
kind: command
title: CurrentDir
symbol: CurrentDir
category: commands/files/files
summary: Returns the current folder.
compat: original
see: [command.changedir]
aliases: [working directory, pwd, cwd]
---

## Syntax

```blitz
dir$ = CurrentDir()
```

## Returns

The full path of the folder that relative paths start from, always with a `\` at the end (`/` on Linux), so `CurrentDir() + "file.txt"` works. At the start it is the folder the program was started from.

## Example

```blitz
Print CurrentDir()
```
