---
id: keyword.restore
kind: keyword
title: Restore
symbol: Restore
category: language/declarations
summary: Move the Data cursor to a label.
compat: original
aliases: [data statements]
see: [keyword.data, keyword.read, keyword.dim]
---

## Usage

Put a dotted label before the desired Data and pass the name without its dot to Restore.

## Example

```blitz
Restore items
Read item$,price
Print item$
Print price
.items
Data "Map",3
```
