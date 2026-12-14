---
id: keyword.exit
kind: keyword
title: Exit
symbol: Exit
category: language/control
summary: Leave the innermost loop immediately.
compat: original
aliases: [loops]
see: [keyword.repeat, keyword.until, keyword.forever, keyword.while, keyword.for]
---

## Usage

Control continues after the loop. Use Return to leave a function instead.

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
