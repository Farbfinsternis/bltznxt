---
id: keyword.str
kind: keyword
title: Str
symbol: Str
category: language/values
summary: Convert a numeric value to a string.
compat: original
aliases: [conversion, Datentypen]
see: [keyword.float, keyword.int, keyword.pi, keyword.abs, keyword.const]
---

## Usage

Store the result in a variable ending in $ or concatenate it with a label.

## Example

```blitz
radius# = Float("2.5")
distance# = 2 * Pi * radius
Print "Rounded length " + Str(Int(distance))
```
