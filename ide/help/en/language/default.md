---
id: keyword.default
kind: keyword
title: Default
symbol: Default
category: language/control
summary: Handle unmatched values in Select.
compat: original
aliases: [switch, End Select]
see: [keyword.select, keyword.case, keyword.if]
---

## Usage

Use a final Default branch for unexpected input. Without it an unmatched value skips the block.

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
