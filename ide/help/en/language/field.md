---
id: keyword.field
kind: keyword
title: Field
symbol: Field
category: language/types
summary: Declare data stored in every object of a type.
compat: original
aliases: [Typen, objects, End Type]
see: [keyword.type, keyword.new, keyword.each, keyword.delete, keyword.null, keyword.first, keyword.handle, keyword.dim]
---

## Usage

Use a type suffix for each field. Access a field through the object variable with a backslash.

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
