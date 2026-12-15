---
id: keyword.null
kind: keyword
title: Null
symbol: Null
category: language/types
summary: Represent the absence of an object.
compat: original
aliases: [Typen, objects, End Type]
see: [keyword.type, keyword.field, keyword.new, keyword.each, keyword.delete, keyword.first, keyword.handle, keyword.dim]
---

## Usage

Check a reference before accessing fields. Empty lists return Null for First and Last.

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
