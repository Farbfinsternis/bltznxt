---
id: command.hex
kind: command
title: Hex
symbol: Hex
category: commands/basics/strings
summary: Returns an integer as eight hexadecimal digits.
compat: original
see: [command.bin]
aliases: [hexadecimal, base 16]
---

## Syntax

```blitz
s$ = Hex(n)
```

## Parameters

| Parameter | Description |
|---|---|
| n | Any integer. |

## Returns

Always eight digits `0` to `9` and `A` to `F`, with leading zeros and without a prefix: `Hex(255)` is `"000000FF"`, `Hex(-1)` is `"FFFFFFFF"`. In the source a hexadecimal number is written with `$`, for example `$FF`.

## Example

```blitz
colour = $FF8000
Print "Colour: $" + Hex(colour)
Print "Without zeros: " + Right(Hex(colour), 6)
```
