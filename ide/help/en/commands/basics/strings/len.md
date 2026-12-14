---
id: command.len
kind: command
title: Len
symbol: Len
category: commands/basics/strings
summary: Returns the number of characters in a string.
compat: original
see: [command.left, command.right, command.mid]
aliases: [length, string length]
---

## Syntax

```blitz
count = Len(s$)
```

## Parameters

| Parameter | Description |
|---|---|
| s$ | Any string. |

## Returns

The number of characters; 0 for an empty string. Strings use the Windows code page (one byte per character), so `Len` counts bytes.

## Example

```blitz
name$ = "Blitz"
Print name + " has " + Len(name) + " letters"
```
