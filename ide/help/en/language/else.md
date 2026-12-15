---
id: keyword.else
kind: keyword
title: Else
symbol: Else
category: language/control
summary: Run the fallback branch of an If statement.
compat: original
aliases: [Kontrollstrukturen, conditionals, branching]
see: [keyword.if, keyword.then, keyword.elseif, keyword.endif, keyword.select, keyword.true, keyword.and]
---

## Usage

Place this after all ElseIf tests and before EndIf. It takes no condition.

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
