---
id: keyword.read
kind: keyword
title: Read
symbol: Read
category: language/declarations
summary: Take the next value from the Data sequence.
compat: original
aliases: [data statements]
see: [keyword.data, keyword.restore, keyword.dim]
---

## Usage

Each destination consumes one entry. Match the destination types and avoid reading beyond the last item.

## Example

```blitz
Restore items
Read item$,price
Print item$
Print price
.items
Data "Map",3
```
