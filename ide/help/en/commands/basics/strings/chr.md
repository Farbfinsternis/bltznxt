---
id: command.chr
kind: command
title: Chr
symbol: Chr
category: commands/basics/strings
summary: Returns a string of one character with the given character code.
compat: original
see: [command.asc]
aliases: [character, char, ascii]
---

## Syntax

```blitz
s$ = Chr(n)
```

## Parameters

| Parameter | Description |
|---|---|
| n | Character code from 0 to 255 in the Windows code page. Only the lowest 8 bits count, so 321 gives the same as 65. |

## Returns

A string with this one character. Useful for characters you cannot type in the source, such as a quotation mark (`Chr(34)`) or a tab (`Chr(9)`).

## Example

```blitz
Print "She said " + Chr(34) + "Hello" + Chr(34)
For c = 65 To 70
    Write Chr(c)
Next
Print
```
