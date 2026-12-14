---
id: keyword.endif
kind: keyword
title: EndIf
symbol: EndIf
category: language/control
summary: Close a multiline If statement.
compat: original
aliases: [Kontrollstrukturen, conditionals, branching]
see: [keyword.if, keyword.then, keyword.elseif, keyword.else, keyword.select, keyword.true, keyword.and]
---

## Usage

Use one EndIf for each nested block. A single-line If ends at the line break.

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
