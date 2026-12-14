---
id: keyword.sar
kind: keyword
title: Sar
symbol: Sar
category: language/operators
summary: Shift integer bits right while preserving the sign.
compat: original
aliases: [bit shifts]
see: [keyword.shl, keyword.shr, keyword.and, keyword.or]
---

## Usage

An arithmetic shift fills high bits with the old sign bit. Compare the results for a negative input.

## Example

```blitz
Print 1 Shl 3
Print -8 Shr 1
Print -8 Sar 1
```
