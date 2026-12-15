---
id: keyword.type
kind: keyword
title: Type
symbol: Type
category: language/types
summary: Define a record with named fields and a list of instances.
compat: original
aliases: [Typen, objects, End Type]
see: [keyword.field, keyword.new, keyword.each, keyword.delete, keyword.null, keyword.first, keyword.handle, keyword.dim]
---

## Usage

Place Field declarations between Type and End Type. Declare a reference with a dot followed by the type name.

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
