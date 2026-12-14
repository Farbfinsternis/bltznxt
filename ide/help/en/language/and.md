---
id: keyword.and
kind: keyword
title: And
symbol: And
category: language/operators
summary: Keep the bits set in both operands.
compat: original
aliases: [logic, bitwise]
see: [keyword.or, keyword.xor, keyword.not, keyword.true, keyword.false, keyword.if]
---

## Usage

Combine comparisons to require both conditions. Use a mask to test a specific bit in an integer.

## Example

```blitz
flags = 1 Or 4
If (flags And 4) <> 0 Then Print "Active"
flags = flags Xor 4
If Not (flags And 4) Then Print "Inactive"
```
