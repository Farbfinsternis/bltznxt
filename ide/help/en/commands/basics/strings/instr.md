---
id: command.instr
kind: command
title: Instr
symbol: Instr
category: commands/basics/strings
summary: Finds a string inside another and returns its position, or 0 if it is not there.
compat: original
see: [command.mid, command.replace]
aliases: [find, search, indexof, position]
---

## Syntax

```blitz
pos = Instr(s$, sub$[, start])
```

## Parameters

| Parameter | Description |
|---|---|
| s$ | The string to search in. |
| sub$ | The string to look for. Upper and lower case count: `"a"` does not find `"A"`. |
| start | Position to start the search at; the first character is 1. Default 1. |

## Returns

The position of the first match at or after `start` (the first character is 1), or 0 if there is none.

## Errors

A `start` of 0 or less stops the program with the runtime error `parameter must be greater than 0`.

## Example

```blitz
; Split "name=value" at the equals sign
entry$ = "volume=80"
p = Instr(entry, "=")
If p > 0
    Print "Key: " + Left(entry, p - 1)
    Print "Value: " + Mid(entry, p + 1)
EndIf
```
