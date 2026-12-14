---
id: command.rset
kind: command
title: RSet
symbol: RSet
category: commands/basics/strings
summary: Returns a string of a fixed length, aligned right: padded with spaces or cut at the start.
compat: original
see: [command.lset, command.right]
aliases: [pad, align right, column]
---

## Syntax

```blitz
result$ = RSet(s$, n)
```

## Parameters

| Parameter | Description |
|---|---|
| s$ | The string. |
| n | Length of the result. 0 gives an empty string. |

## Returns

A string of exactly `n` characters: spaces followed by `s$`, or the last `n` characters of `s$` if it is longer. `RSet("ab", 5)` is `"   ab"`, `RSet("abcdef", 3)` is `"def"`.

## Errors

A negative `n` stops the program with the runtime error `parameter must be positive`.

## Example

```blitz
; Numbers aligned at the right edge
Print RSet(7, 5)
Print RSet(42, 5)
Print RSet(1234, 5)
```
