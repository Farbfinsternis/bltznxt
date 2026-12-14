---
id: keyword.object
kind: keyword
title: Object
symbol: Object
category: language/types
summary: Recover a typed reference from an object handle.
compat: original
aliases: [object ID]
see: [keyword.handle, keyword.type, keyword.null, keyword.delete]
---

## Usage

Give the expected type after a dot. An invalid handle or a type mismatch gives Null.

## Example

```blitz
Type Token
    Field value
End Type
t.Token = New Token
t\value = 7
id = Handle(t)
found.Token = Object.Token(id)
If found <> Null Then Print found\value
Delete t
```
