---
id: keyword.while
kind: keyword
title: While
symbol: While
category: language/control
summary: Repeat a block while a condition remains true.
compat: original
aliases: [loops]
see: [keyword.wend, keyword.repeat, keyword.until, keyword.exit]
---

## Usage

The test runs before the first iteration. Change the tested value inside the block to allow termination.

## Example

```blitz
remaining = 3
While remaining > 0
    Print remaining
    remaining = remaining - 1
Wend
```
