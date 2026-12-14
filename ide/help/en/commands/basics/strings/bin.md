---
id: command.bin
kind: command
title: Bin
symbol: Bin
category: commands/basics/strings
summary: Returns an integer as 32 binary digits.
compat: original
see: [command.hex]
aliases: [binary, base 2, bits]
---

## Syntax

```blitz
s$ = Bin(n)
```

## Parameters

| Parameter | Description |
|---|---|
| n | Any integer. |

## Returns

Always 32 digits `0` and `1`, with leading zeros: `Bin(5)` is `"00000000000000000000000000000101"`. Negative numbers show their two's complement. In the source a binary number is written with `%`, for example `%101`.

## Example

```blitz
flags = %1010
Print Bin(flags)
Print Right(Bin(flags), 4)    ; 1010
```
