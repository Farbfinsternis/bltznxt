---
id: command.debuglog
kind: command
title: DebugLog
symbol: DebugLog
category: commands/basics/debug
summary: Writes a line to the debug log, without disturbing the program's own output.
compat: changed
see: [command.stop, command.runtimestats, command.runtimeerror]
aliases: [log, trace, debug output, console]
---

## Syntax

```blitz
DebugLog text$
```

## Parameters

| Parameter | Description |
|---|---|
| text$ | The line to write. Numbers are converted as with `Print`. |

## Returns

Nothing. With the debugger of the IDE the line appears in the debug console. Without it, it goes to the error output, so it shows up in the terminal and in the IDE's output but stays out of what the program writes with `Print`.

## Differences to Blitz3D

Blitz3D writes to the log of its debugger and shows nothing without it. BLTZNXT writes the line to the error output when no debugger is attached.

## Example

```blitz
For level = 1 To 3
    DebugLog "Loading level " + level
    Print "Level " + level + " ready"
Next
```
