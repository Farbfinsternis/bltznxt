---
id: keyword.data
kind: keyword
title: Data
symbol: Data
category: language/declarations
summary: Embed a sequence of literal values in the program.
compat: original
aliases: [data statements]
see: [keyword.read, keyword.restore, keyword.dim]
---

## Usage

Separate values with commas. Place a label before the sequence to read it again later.

## Example

```blitz
Restore items
Read item$,price
Print item$
Print price
.items
Data "Map",3
```
