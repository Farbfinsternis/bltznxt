---
id: keyword.after
kind: keyword
title: After
symbol: After
category: language/types
summary: Find the next object or place an object after another.
compat: original
aliases: [list order]
see: [keyword.first, keyword.last, keyword.before, keyword.insert, keyword.each, keyword.null, keyword.type]
---

## Usage

After the last object the result is Null. Use Insert to change the order.

## Example

```blitz
Type Card
    Field number
End Type
a.Card = New Card
b.Card = New Card
b\number = 2
Insert b Before a
head.Card = First Card
tail.Card = Last Card
following.Card = After head
previous.Card = Before tail
Print previous\number
Delete Each Card
```
