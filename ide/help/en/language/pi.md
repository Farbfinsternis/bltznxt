---
id: keyword.pi
kind: keyword
title: Pi
symbol: Pi
category: language/values
summary: Use the floating-point circle constant.
compat: original
aliases: [conversion, Datentypen]
see: [keyword.float, keyword.int, keyword.str, keyword.abs, keyword.const]
---

## Usage

Multiply the radius by twice Pi to calculate a circumference. Store the result in a float.

## Example

```blitz
radius# = Float("2.5")
distance# = 2 * Pi * radius
Print "Rounded length " + Str(Int(distance))
```
