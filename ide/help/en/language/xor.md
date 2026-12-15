---
id: keyword.xor
kind: keyword
title: Xor
symbol: Xor
category: language/operators
summary: Set bits that differ between two operands.
compat: original
aliases: [logic, bitwise]
see: [keyword.and, keyword.or, keyword.not, keyword.true, keyword.false, keyword.if]
---

## Usage

Applying the same mask twice restores the original value.

## Example

```blitz
flags = 1 Or 4
If (flags And 4) <> 0 Then Print "Active"
flags = flags Xor 4
If Not (flags And 4) Then Print "Inactive"
```
