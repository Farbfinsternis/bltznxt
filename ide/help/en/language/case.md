---
id: keyword.case
kind: keyword
title: Case
symbol: Case
category: language/control
summary: Match one or more values inside Select.
compat: original
aliases: [switch, End Select]
see: [keyword.select, keyword.default, keyword.if]
---

## Usage

Separate alternatives with commas. After a match execution continues after End Select.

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
