---
id: keyword.shl
kind: keyword
title: Shl
symbol: Shl
category: language/operators
summary: Shift integer bits to the left.
compat: original
aliases: [bit shifts]
see: [keyword.shr, keyword.sar, keyword.and, keyword.or]
---

## Usage

Low bits fill with zeros. Shifting 1 left by a bit position creates a mask.

## Example

```blitz
Print 1 Shl 3
Print -8 Shr 1
Print -8 Sar 1
```
