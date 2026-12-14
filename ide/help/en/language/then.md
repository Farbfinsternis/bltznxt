---
id: keyword.then
kind: keyword
title: Then
symbol: Then
category: language/control
summary: Introduce the action after an If condition.
compat: original
aliases: [Kontrollstrukturen, conditionals, branching]
see: [keyword.if, keyword.elseif, keyword.else, keyword.endif, keyword.select, keyword.true, keyword.and]
---

## Usage

A statement on the same line gives a single-line If. In a block, Then can be omitted.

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
