---
id: keyword.first
kind: keyword
title: First
symbol: First
category: language/types
summary: Get the first instance in a type list.
compat: original
aliases: [list order]
see: [keyword.last, keyword.before, keyword.after, keyword.insert, keyword.each, keyword.null, keyword.type]
---

## Usage

Pass the type name. An empty list returns Null. Use After to move forward.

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
