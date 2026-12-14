---
id: keyword.handle
kind: keyword
title: Handle
symbol: Handle
category: language/types
summary: Obtain an integer identifier for a live object.
compat: original
aliases: [object ID]
see: [keyword.object, keyword.type, keyword.null, keyword.delete]
---

## Usage

Repeated calls for the same object give the same identifier. Null gives zero. Keep identifiers within the current run.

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
