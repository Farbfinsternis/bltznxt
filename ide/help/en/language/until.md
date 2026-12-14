---
id: keyword.until
kind: keyword
title: Until
symbol: Until
category: language/control
summary: Stop a Repeat loop when a condition becomes true.
compat: original
aliases: [loops]
see: [keyword.repeat, keyword.forever, keyword.exit, keyword.while, keyword.for]
---

## Usage

The test runs at the bottom. Use While if the body must be skipped when the initial condition fails.

## Example

```blitz
n = 0
Repeat
    n = n + 1
Until n = 3
Repeat
    Print n
    n = n - 1
    If n = 0 Then Exit
Forever
```
