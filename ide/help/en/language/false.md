---
id: keyword.false
kind: keyword
title: False
symbol: False
category: language/values
summary: Use the integer value 0 for a false condition.
compat: original
aliases: [boolean]
see: [keyword.true, keyword.if, keyword.and, keyword.not]
---

## Usage

Initialize a flag to False and set it to True when the state changes.

## Example

```blitz
ready = False
If Not ready Then ready = True
If ready Then Print "Ready"
```
