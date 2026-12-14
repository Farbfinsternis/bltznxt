---
id: command.setenv
kind: command
title: SetEnv
symbol: SetEnv
category: commands/basics/system
summary: Sets an environment variable for this program and the programs it starts.
compat: original
see: [command.getenv, command.execfile]
aliases: [environment variable, env]
---

## Syntax

```blitz
SetEnv key$, val$
```

## Parameters

| Parameter | Description |
|---|---|
| key$ | Name of the variable. |
| val$ | The new value. |

## Returns

Nothing. The change applies to this program and to programs it starts afterwards with [ExecFile](help:command.execfile). It does not change the settings of the system.

## Example

```blitz
SetEnv "MYGAME_MODE", "demo"
Print "Mode: " + GetEnv("MYGAME_MODE")
```
