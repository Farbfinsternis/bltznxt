---
id: command.mid
kind: command
title: Mid
symbol: Mid
category: commands/basics/strings
summary: Returns a part of a string, starting at a given position.
compat: original
see: [command.left, command.right, command.instr]
aliases: [substring, substr, part of string]
---

## Syntax

```blitz
part$ = Mid(s$, pos[, n])
```

## Parameters

| Parameter | Description |
|---|---|
| s$ | The string. |
| pos | Position of the first character; the first character of the string is 1. |
| n | Number of characters. Leave it out, or pass a negative number, to get everything up to the end. |

## Returns

Up to `n` characters of `s$`, starting at `pos`. If `pos` is past the end of the string, the result is an empty string.

## Errors

A `pos` of 0 or less stops the program with the runtime error `parameter must be greater than 0`.

## Example

```blitz
; Go through a string character by character
word$ = "Blitz"
For i = 1 To Len(word)
    Print i + ": " + Mid(word, i, 1)
Next
```
