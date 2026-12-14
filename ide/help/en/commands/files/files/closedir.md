---
id: command.closedir
kind: command
title: CloseDir
symbol: CloseDir
category: commands/files/files
summary: Closes a folder opened with ReadDir.
compat: original
see: [command.readdir]
aliases: [close directory]
---

## Syntax

```blitz
CloseDir dir
```

## Parameters

| Parameter | Description |
|---|---|
| dir | A handle from `ReadDir`. |

## Returns

Nothing.

## Example

```blitz
d = ReadDir(".")
Print NextFile(d)
CloseDir d
```
