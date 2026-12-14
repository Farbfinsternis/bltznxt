---
id: keyword.dim
kind: keyword
title: Dim
symbol: Dim
category: language/declarations
summary: Allocate an array with inclusive upper bounds.
compat: original
aliases: [arrays, Felder]
see: [keyword.for, keyword.type]
---

## Usage

Dim scores(3) creates four elements, numbered 0 to 3. Separate dimensions with commas for a grid.

## Example

```blitz
Dim scores(3)
scores(3) = 42
For i = 0 To 3
    Print scores(i)
Next
```
