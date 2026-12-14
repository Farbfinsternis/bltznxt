---
id: command.trim
kind: command
title: Trim
symbol: Trim
category: commands/basics/strings
summary: Removes spaces, tabs, line breaks and other invisible characters from both ends of a string.
compat: original
see: [command.replace, command.lset, command.rset]
aliases: [strip, whitespace]
---

## Syntax

```blitz
result$ = Trim(s$)
```

## Parameters

| Parameter | Description |
|---|---|
| s$ | Any string. |

## Returns

A copy of `s$` without the characters with codes 0 to 32 and 127 at the start and at the end: spaces, tabs, carriage return, line feed and other control characters. Characters in the middle stay.

## Example

```blitz
name$ = "   Anna  " + Chr(9)
Print "[" + Trim(name) + "]"     ; [Anna]
```
