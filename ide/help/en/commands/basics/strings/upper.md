---
id: command.upper
kind: command
title: Upper
symbol: Upper
category: commands/basics/strings
summary: Returns a string with all letters a to z in upper case.
compat: original
see: [command.lower]
aliases: [uppercase, capitals, toupper]
---

## Syntax

```blitz
result$ = Upper(s$)
```

## Parameters

| Parameter | Description |
|---|---|
| s$ | Any string. |

## Returns

A copy of `s$` in which `a` to `z` became `A` to `Z`. Other characters, including accented letters such as `ä` or `é`, stay as they are.

## Example

```blitz
answer$ = "yes"
If Upper(answer) = "YES" Then Print "Confirmed"
```
