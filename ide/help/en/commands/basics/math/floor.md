---
id: command.floor
kind: command
title: Floor
symbol: Floor
category: commands/basics/math
summary: Rounds a number down to the next whole number and returns it as a float.
compat: original
see: [command.ceil]
aliases: [round down, truncate]
---

## Syntax

```blitz
value# = Floor(x#)
```

## Parameters

| Parameter | Description |
|---|---|
| x# | Any number. |

## Returns

The largest whole number that is not greater than `x#`, as a float: `Floor(2.7)` is 2.0, `Floor(-2.5)` is -3.0.

`Int()` and assigning a float to an integer variable round to the nearest whole number instead (`Int(2.7)` is 3).

## Example

```blitz
; Tile under a position on a map of 32 x 32 pixel tiles
x# = 100.5
tile = Floor(x / 32)
Print "Tile column: " + tile
```
