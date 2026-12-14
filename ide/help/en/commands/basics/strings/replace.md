---
id: command.replace
kind: command
title: Replace
symbol: Replace
category: commands/basics/strings
summary: Replaces every occurrence of a text in a string with another text.
compat: original
see: [command.instr, command.trim]
aliases: [search and replace, substitute]
---

## Syntax

```blitz
result$ = Replace(s$, from$, to$)
```

## Parameters

| Parameter | Description |
|---|---|
| s$ | The string to change. |
| from$ | The text to look for. Upper and lower case count. An empty `from$` leaves the string as it is. |
| to$ | The text that takes its place; may be empty to remove `from$`. |

## Returns

A copy of `s$` with every occurrence of `from$` replaced, from left to right. The inserted text is not searched again, so `Replace("aaa", "a", "aa")` is `"aaaaaa"`.

## Example

```blitz
message$ = "Hello NAME, welcome back, NAME!"
Print Replace(message, "NAME", "Anna")
Print Replace("1,234,567", ",", "")
```
