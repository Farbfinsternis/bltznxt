---
id: keyword.last
kind: keyword
title: Last
symbol: Last
category: language/types
summary: Get the last instance in a type list.
compat: original
aliases: [list order]
see: [keyword.first, keyword.before, keyword.after, keyword.insert, keyword.each, keyword.null, keyword.type]
---

## Usage

Pass the type name. Check for Null before using the result or moving backwards.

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
