---
id: keyword.for
kind: keyword
title: For
symbol: For
category: language/control
summary: Repeat a block with a counter or visit each object of a type.
compat: original
aliases: [Schleifen, loops]
see: [keyword.to, keyword.step, keyword.next, keyword.each, keyword.exit, keyword.while]
---

## Usage

Give the counter an initial value and an inclusive limit. Use For Each syntax with a typed variable to traverse objects.

## Example

```blitz
For count = 5 To 1 Step -2
    Print count
Next
```
