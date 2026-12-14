---
id: keyword.select
kind: keyword
title: Select
symbol: Select
category: language/control
summary: Choose a branch by matching a value against cases.
compat: original
aliases: [switch, End Select]
see: [keyword.case, keyword.default, keyword.if]
---

## Usage

Evaluate the selector once and finish the branches with End Select.

## Example

```blitz
level = 2
Select level
    Case 1,2
        Print "Tutorial"
    Case 3
        Print "Final"
    Default
        Print "Unknown level"
End Select
```
