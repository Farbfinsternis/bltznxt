---
id: keyword.const
kind: keyword
title: Const
symbol: Const
category: language/declarations
summary: Give a fixed value a name.
compat: original
aliases: [scope, Variablen]
see: [keyword.function, keyword.return, keyword.local, keyword.global, keyword.gosub, keyword.int]
---

## Usage

Initialize the constant with a constant expression. Use a variable if the value changes during play.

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
