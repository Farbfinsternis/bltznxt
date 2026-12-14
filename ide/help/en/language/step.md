---
id: keyword.step
kind: keyword
title: Step
symbol: Step
category: language/control
summary: Change the increment of a For loop.
compat: original
aliases: [Schleifen, loops]
see: [keyword.for, keyword.to, keyword.next, keyword.each, keyword.exit, keyword.while]
---

## Usage

The default increment is one. Use a negative step for a countdown and avoid zero to ensure progress.

## Example

```blitz
For count = 5 To 1 Step -2
    Print count
Next
```
