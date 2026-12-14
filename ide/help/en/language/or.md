---
id: keyword.or
kind: keyword
title: Or
symbol: Or
category: language/operators
summary: Set the bits present in either operand.
compat: original
aliases: [logic, bitwise]
see: [keyword.and, keyword.xor, keyword.not, keyword.true, keyword.false, keyword.if]
---

## Usage

Use Or to combine flags or accept either of two comparisons.

## Example

```blitz
flags = 1 Or 4
If (flags And 4) <> 0 Then Print "Active"
flags = flags Xor 4
If Not (flags And 4) Then Print "Inactive"
```
