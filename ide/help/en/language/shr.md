---
id: keyword.shr
kind: keyword
title: Shr
symbol: Shr
category: language/operators
summary: Shift integer bits right with zero fill.
compat: original
aliases: [bit shifts]
see: [keyword.shl, keyword.sar, keyword.and, keyword.or]
---

## Usage

Use this logical shift to move a bit field down without extending the sign.

## Example

```blitz
Print 1 Shl 3
Print -8 Shr 1
Print -8 Sar 1
```
