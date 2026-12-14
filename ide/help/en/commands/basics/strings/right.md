---
id: command.right
kind: command
title: Right
symbol: Right
category: commands/basics/strings
summary: Returns the last characters of a string.
compat: original
see: [command.left, command.mid, command.len]
aliases: [substring, end of string, extension]
---

## Syntax

```blitz
part$ = Right(s$, n)
```

## Parameters

| Parameter | Description |
|---|---|
| s$ | The string. |
| n | Number of characters. If it is larger than the string, the whole string is returned; 0 gives an empty string. |

## Returns

The last `n` characters of `s$`.

## Errors

A negative `n` stops the program with the runtime error `parameter must be positive`.

## Example

```blitz
file$ = "player.png"
If Lower(Right(file, 4)) = ".png" Then Print file + " is a PNG image"
```
