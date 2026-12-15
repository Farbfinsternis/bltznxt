---
id: keyword.local
kind: keyword
title: Local
symbol: Local
category: language/declarations
summary: Declare a variable for the current scope.
compat: original
aliases: [scope, Variablen]
see: [keyword.function, keyword.return, keyword.global, keyword.const, keyword.gosub, keyword.int]
---

## Usage

A local inside a function belongs to that call. Its value is unavailable to the caller unless returned.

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
