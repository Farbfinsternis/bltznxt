---
id: command.lower
kind: command
title: Lower
symbol: Lower
category: commands/basics/strings
summary: Returns a string with all letters A to Z in lower case.
compat: original
see: [command.upper]
aliases: [lowercase, tolower]
---

## Syntax

```blitz
result$ = Lower(s$)
```

## Parameters

| Parameter | Description |
|---|---|
| s$ | Any string. |

## Returns

A copy of `s$` in which `A` to `Z` became `a` to `z`. Other characters, including accented letters such as `Ä` or `É`, stay as they are.

## Example

```blitz
; Compare file names without caring about case
file$ = "Level1.TXT"
If Lower(file) = "level1.txt" Then Print "Found the level"
```
