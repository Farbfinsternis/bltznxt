---
id: keyword.forever
kind: keyword
title: Forever
symbol: Forever
category: language/control
summary: Repeat unconditionally at the end of a Repeat loop.
compat: original
aliases: [loops]
see: [keyword.repeat, keyword.until, keyword.exit, keyword.while, keyword.for]
---

## Usage

Provide a way out such as Exit in response to a completed task or player input.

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
