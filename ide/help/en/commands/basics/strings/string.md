---
id: command.string
kind: command
title: String
symbol: String
category: commands/basics/strings
summary: Returns a string repeated a number of times.
compat: original
see: [command.lset, command.rset]
aliases: [repeat, replicate]
---

## Syntax

```blitz
result$ = String(s$, n)
```

## Parameters

| Parameter | Description |
|---|---|
| s$ | The string to repeat. |
| n | How often. 0 or less gives an empty string. |

## Returns

`s$` repeated `n` times: `String("ab", 3)` is `"ababab"`.

## Example

```blitz
; A simple bar chart
Print "Red   " + String("#", 12)
Print "Green " + String("#", 5)
Print "Blue  " + String("#", 8)
```
