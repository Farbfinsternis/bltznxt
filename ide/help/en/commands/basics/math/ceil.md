---
id: command.ceil
kind: command
title: Ceil
symbol: Ceil
category: commands/basics/math
summary: Rounds a number up to the next whole number and returns it as a float.
compat: original
see: [command.floor]
aliases: [ceiling, round up]
---

## Syntax

```blitz
value# = Ceil(x#)
```

## Parameters

| Parameter | Description |
|---|---|
| x# | Any number. |

## Returns

The smallest whole number that is not less than `x#`, as a float: `Ceil(2.1)` is 3.0, `Ceil(-2.5)` is -2.0.

## Example

```blitz
; Pages needed for 53 lines with 20 lines per page
lines = 53
pages = Ceil(lines / 20.0)
Print pages + " pages"
```
