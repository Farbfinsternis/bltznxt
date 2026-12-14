---
id: command.createdir
kind: command
title: CreateDir
symbol: CreateDir
category: commands/files/files
summary: Creates a folder.
compat: original
see: [command.deletedir, command.filetype]
aliases: [make directory, mkdir, new folder]
---

## Syntax

```blitz
CreateDir dir$
```

## Parameters

| Parameter | Description |
|---|---|
| dir$ | The new folder. Only the last part of the path is created; the folder above it must exist. |

## Returns

Nothing. An existing folder is left as it is.

## Example

```blitz
CreateDir "saves"
Print FileType("saves")
DeleteDir "saves"
```
