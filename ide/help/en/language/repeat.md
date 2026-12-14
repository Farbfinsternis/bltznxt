---
id: keyword.repeat
kind: keyword
title: Repeat
symbol: Repeat
category: language/control
summary: Start a loop that always runs at least once.
compat: original
aliases: [loops]
see: [keyword.until, keyword.forever, keyword.exit, keyword.while, keyword.for]
---

## Usage

Finish with Until and a condition or use Forever with an explicit exit.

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
