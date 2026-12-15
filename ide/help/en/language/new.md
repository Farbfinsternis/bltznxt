---
id: keyword.new
kind: keyword
title: New
symbol: New
category: language/types
summary: Create an object and add it to its type list.
compat: original
aliases: [Typen, objects, End Type]
see: [keyword.type, keyword.field, keyword.each, keyword.delete, keyword.null, keyword.first, keyword.handle, keyword.dim]
---

## Usage

Assign the result to a variable of the same type. Each instance has its own field values.

## Example

```blitz
Type Player
    Field nick$
End Type
p.Player = New Player
p\nick = "Jo"
For current.Player = Each Player
    Print current\nick
Next
Delete p
p = Null
```
