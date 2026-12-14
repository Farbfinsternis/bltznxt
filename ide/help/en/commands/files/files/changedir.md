---
id: command.changedir
kind: command
title: ChangeDir
symbol: ChangeDir
category: commands/files/files
summary: Changes the current folder.
compat: original
see: [command.currentdir]
aliases: [cd, chdir, working directory]
---

## Syntax

```blitz
ChangeDir dir$
```

## Parameters

| Parameter | Description |
|---|---|
| dir$ | The new folder, absolute or relative to the current one; `..` goes up. |

## Returns

Nothing. All relative paths start there afterwards. If the folder does not exist, a line on the error output says so and the current folder stays.

## Example

```blitz
Print CurrentDir()
ChangeDir ".."
Print CurrentDir()
```
