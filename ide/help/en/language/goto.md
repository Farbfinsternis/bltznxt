---
id: keyword.goto
kind: keyword
title: Goto
symbol: Goto
category: language/control
summary: Jump directly to a label.
compat: original
aliases: [labels, Sprungmarken]
see: [keyword.gosub, keyword.return, keyword.function]
---

## Usage

Declare the target with a leading dot and omit the dot when jumping. Goto saves no return address.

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
