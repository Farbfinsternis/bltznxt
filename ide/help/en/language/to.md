---
id: keyword.to
kind: keyword
title: To
symbol: To
category: language/control
summary: Set the inclusive bound of a counting loop.
compat: original
aliases: [Schleifen, loops]
see: [keyword.for, keyword.step, keyword.next, keyword.each, keyword.exit, keyword.while]
---

## Usage

A positive step stops above the limit. A negative step stops below it. An incompatible starting value skips the loop.

## Example

```blitz
For count = 5 To 1 Step -2
    Print count
Next
```
