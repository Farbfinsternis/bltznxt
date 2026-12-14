---
id: command.asc
kind: command
title: Asc
symbol: Asc
category: commands/basics/strings
summary: Returns the character code of the first character of a string.
compat: original
see: [command.chr]
aliases: [ascii, character code, ord]
---

## Syntax

```blitz
code = Asc(s$)
```

## Parameters

| Parameter | Description |
|---|---|
| s$ | Any string. Only its first character counts. |

## Returns

The code of the first character, from 0 to 255 (Windows code page: 65 for `A`, 228 for `ä`), or -1 for an empty string.

## Example

```blitz
Print Asc("A")      ; 65
Print Asc("abc")    ; 97, only the first character counts
Print Asc("")       ; -1
```
