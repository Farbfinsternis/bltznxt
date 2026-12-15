---
id: keyword.not
kind: keyword
title: Not
symbol: Not
category: language/operators
summary: Reverse the truth of a condition.
compat: original
aliases: [logic, bitwise]
see: [keyword.and, keyword.or, keyword.xor, keyword.true, keyword.false, keyword.if]
---

## Usage

Zero becomes true and nonzero becomes false. Use Xor with a mask to toggle individual bits.

## Example

```blitz
flags = 1 Or 4
If (flags And 4) <> 0 Then Print "Active"
flags = flags Xor 4
If Not (flags And 4) Then Print "Inactive"
```
