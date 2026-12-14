---
id: keyword.return
kind: keyword
title: Return
symbol: Return
category: language/declarations
summary: Leave a function or resume after Gosub.
compat: original
aliases: [scope, Variablen]
see: [keyword.function, keyword.local, keyword.global, keyword.const, keyword.gosub, keyword.int]
---

## Usage

Inside a function, provide a value matching its result type. A labelled subroutine uses Return alone.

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
