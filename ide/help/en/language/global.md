---
id: keyword.global
kind: keyword
title: Global
symbol: Global
category: language/declarations
summary: Share a variable between the main program and functions.
compat: original
aliases: [scope, Variablen]
see: [keyword.function, keyword.return, keyword.local, keyword.const, keyword.gosub, keyword.int]
---

## Usage

Declare it before use. Changes made in a function remain visible after the call.

## Example

```blitz
Const Bonus = 5
Global points = 10
Function Award(amount)
    Local total = points + amount
    Return total
End Function
Print Award(Bonus)
```
