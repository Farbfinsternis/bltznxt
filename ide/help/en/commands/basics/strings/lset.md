---
id: command.lset
kind: command
title: LSet
symbol: LSet
category: commands/basics/strings
summary: Returns a string of a fixed length, aligned left: padded with spaces or cut at the end.
compat: original
see: [command.rset, command.left]
aliases: [pad, align left, column]
---

## Syntax

```blitz
result$ = LSet(s$, n)
```

## Parameters

| Parameter | Description |
|---|---|
| s$ | The string. |
| n | Length of the result. 0 gives an empty string. |

## Returns

A string of exactly `n` characters: `s$` followed by spaces, or the first `n` characters of `s$` if it is longer. `LSet("ab", 5)` is `"ab   "`, `LSet("abcdef", 3)` is `"abc"`.

## Errors

A negative `n` stops the program with the runtime error `parameter must be positive`.

## Example

```blitz
; A table with columns
Print LSet("Name", 10) + RSet("Score", 6)
Print LSet("Anna", 10) + RSet(1200, 6)
Print LSet("Bob", 10) + RSet(85, 6)
```
