---
id: command.left
kind: command
title: Left
symbol: Left
category: commands/basics/strings
summary: Returns the first characters of a string.
compat: original
see: [command.right, command.mid, command.len]
aliases: [substring, start of string]
---

## Syntax

```blitz
part$ = Left(s$, n)
```

## Parameters

| Parameter | Description |
|---|---|
| s$ | The string. |
| n | Number of characters. If it is larger than the string, the whole string is returned; 0 gives an empty string. |

## Returns

The first `n` characters of `s$`.

## Errors

A negative `n` stops the program with the runtime error `parameter must be positive`.

## Example

```blitz
file$ = "level07.dat"
Print Left(file, 5)     ; level
```
