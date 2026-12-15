---
id: keyword.if
kind: keyword
title: If
symbol: If
category: language/control
summary: Run code when a condition is true.
compat: original
aliases: [Kontrollstrukturen, conditionals, branching]
see: [keyword.then, keyword.elseif, keyword.else, keyword.endif, keyword.select, keyword.true, keyword.and]
---

## Usage

Zero is false. Use a single line with Then for one action or end a block with EndIf.

## Example

```blitz
lives = 2
If lives = 0
    Print "Game over"
ElseIf lives = 1
    Print "Last chance"
Else
    Print lives
EndIf
If lives > 0 Then Print "Play"
```
