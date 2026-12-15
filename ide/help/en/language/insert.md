---
id: keyword.insert
kind: keyword
title: Insert
symbol: Insert
category: language/types
summary: Move an existing instance within its type list.
compat: original
aliases: [list order]
see: [keyword.first, keyword.last, keyword.before, keyword.after, keyword.each, keyword.null, keyword.type]
---

## Usage

Specify Before or After and another instance of the same type. The object retains its fields.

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
