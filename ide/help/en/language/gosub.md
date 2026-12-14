---
id: keyword.gosub
kind: keyword
title: Gosub
symbol: Gosub
category: language/control
summary: Call a labelled subroutine and resume after Return.
compat: original
aliases: [labels, Sprungmarken]
see: [keyword.goto, keyword.return, keyword.function]
---

## Usage

Keep ordinary execution from falling into the subroutine. Use a function for parameters and local scope.

## Example

```blitz
Gosub greeting
Goto finished
.greeting
Print "Welcome"
Return
.finished
Print "Ready"
```
