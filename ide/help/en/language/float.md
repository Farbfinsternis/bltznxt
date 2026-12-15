---
id: keyword.float
kind: keyword
title: Float
symbol: Float
category: language/values
summary: Convert a number or numeric string to a floating-point value.
compat: original
aliases: [conversion, Datentypen]
see: [keyword.int, keyword.str, keyword.pi, keyword.abs, keyword.const]
---

## Usage

Use a variable ending in # to keep the fraction. Convert before division when both operands are integers.

## Example

```blitz
radius# = Float("2.5")
distance# = 2 * Pi * radius
Print "Rounded length " + Str(Int(distance))
```
