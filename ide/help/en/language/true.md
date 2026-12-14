---
id: keyword.true
kind: keyword
title: True
symbol: True
category: language/values
summary: Use the integer value 1 for a true condition.
compat: original
aliases: [boolean]
see: [keyword.false, keyword.if, keyword.and, keyword.not]
---

## Usage

Conditions accept any nonzero value. Compare against zero if a flag may contain a number other than one.

## Example

```blitz
ready = False
If Not ready Then ready = True
If ready Then Print "Ready"
```
