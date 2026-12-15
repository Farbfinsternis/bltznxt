---
id: keyword.delete
kind: keyword
title: Delete
symbol: Delete
category: language/types
summary: Remove an instance from its type list.
compat: original
aliases: [Typen, objects, End Type]
see: [keyword.type, keyword.field, keyword.new, keyword.each, keyword.null, keyword.first, keyword.handle, keyword.dim]
---

## Usage

Stop using references to a deleted object. Delete Each followed by a type name removes the whole list.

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
