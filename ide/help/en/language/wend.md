---
id: keyword.wend
kind: keyword
title: Wend
symbol: Wend
category: language/control
summary: End a While loop and return to its test.
compat: original
aliases: [loops]
see: [keyword.while, keyword.repeat, keyword.until, keyword.exit]
---

## Usage

Pair each nested While with its own Wend. Use Exit for an early stop.

## Example

```blitz
remaining = 3
While remaining > 0
    Print remaining
    remaining = remaining - 1
Wend
```
