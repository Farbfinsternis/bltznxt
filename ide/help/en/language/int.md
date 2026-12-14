---
id: keyword.int
kind: keyword
title: Int
symbol: Int
category: language/values
summary: Convert a value to an integer.
compat: original
aliases: [conversion, Datentypen]
see: [keyword.float, keyword.str, keyword.pi, keyword.abs, keyword.const]
---

## Usage

Floating-point values round to the nearest integer with ties to even. Int(2.5) gives 2 and Int(3.5) gives 4. A string is read as integer text.

## Example

```blitz
radius# = Float("2.5")
distance# = 2 * Pi * radius
Print "Rounded length " + Str(Int(distance))
```
