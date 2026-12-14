---
id: keyword.before
kind: keyword
title: Before
symbol: Before
category: language/types
summary: Find the previous object or place an object before another.
compat: original
aliases: [list order]
see: [keyword.first, keyword.last, keyword.after, keyword.insert, keyword.each, keyword.null, keyword.type]
---

## Usage

Before the first object the result is Null. With Insert the following object is the destination.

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
