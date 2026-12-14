---
id: keyword.function
kind: keyword
title: Function
symbol: Function
category: language/declarations
summary: Define a named block with parameters and a result.
compat: original
aliases: [scope, Variablen]
see: [keyword.return, keyword.local, keyword.global, keyword.const, keyword.gosub, keyword.int]
---

## Usage

Use a type suffix on the function name for a float or string result. Close the definition with End Function.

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
