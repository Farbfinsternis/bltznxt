---
id: command.getenv
kind: command
title: GetEnv
symbol: GetEnv
category: commands/basics/system
summary: Returns the value of an environment variable.
compat: original
see: [command.setenv, command.systemproperty]
aliases: [environment variable, env]
---

## Syntax

```blitz
value$ = GetEnv(key$)
```

## Parameters

| Parameter | Description |
|---|---|
| key$ | Name of the variable, for example `"PATH"`. On Windows upper and lower case do not matter, on Linux they do. |

## Returns

The value, or an empty string if the variable does not exist.

## Example

```blitz
user$ = GetEnv("USERNAME")
If user = "" Then user = GetEnv("USER")    ; Linux
Print "Hello, " + user
```
