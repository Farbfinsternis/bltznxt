---
id: keyword.each
kind: keyword
title: Each
symbol: Each
category: language/types
summary: Visit all instances of a custom type.
compat: original
aliases: [Typen, objects, End Type]
see: [keyword.type, keyword.field, keyword.new, keyword.delete, keyword.null, keyword.first, keyword.handle, keyword.dim]
---

## Usage

Use a typed loop variable and end the traversal with Next. An empty list skips the body.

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
