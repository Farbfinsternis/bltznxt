---
id: command.commandline
kind: command
title: CommandLine
symbol: CommandLine
category: commands/basics/system
summary: Returns the parameters the program was started with.
compat: original
since: 0.11.0
see: [command.getenv, command.execfile]
aliases: [arguments, args, parameters, argv]
---

## Syntax

```blitz
params$ = CommandLine()
```

## Returns

Everything after the program name, exactly as it was typed, quotation marks included: `game.exe -level 3 "my save"` gives `-level 3 "my save"`. Without parameters the result is an empty string.

To try it, start the built program from a terminal, for example `mygame.exe -debug`.

> **Note:** On Linux the system passes the parameters one by one. BLTZNXT puts them back together and adds quotation marks around each parameter that contains a space or is empty, so the result looks the same as on Windows.

## Example

```blitz
params$ = CommandLine()
If params = ""
    Print "Started without parameters"
Else
    Print "Parameters: " + params
    If Instr(" " + params + " ", " -debug ") Then Print "Debug mode is on"
EndIf
```
