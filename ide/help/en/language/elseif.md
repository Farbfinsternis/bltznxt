---
id: keyword.elseif
kind: keyword
title: ElseIf
symbol: ElseIf
category: language/control
summary: Test another condition when earlier branches failed.
compat: original
aliases: [Kontrollstrukturen, conditionals, branching]
see: [keyword.if, keyword.then, keyword.else, keyword.endif, keyword.select, keyword.true, keyword.and]
---

## Usage

Put the more specific test first. Only the first matching branch runs.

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
