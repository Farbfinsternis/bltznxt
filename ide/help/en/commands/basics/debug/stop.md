---
id: command.stop
kind: command
title: Stop
symbol: Stop
category: commands/basics/debug
summary: Halts the program in the debugger at this line, like a breakpoint in the code.
compat: changed
see: [command.debuglog, command.runtimestats]
aliases: [breakpoint, halt, pause, debugger]
---

## Syntax

```blitz
Stop
```

## Returns

Nothing. With the debugger of the IDE, the program halts here: you can look at the variables and step on from this line. Without the debugger, `Stop` does nothing and the program continues.

## Differences to Blitz3D

Without a debugger, Blitz3D suspends the program until its window is activated again. BLTZNXT continues, because there is nothing to inspect.

## Example

```blitz
score = 0
For i = 1 To 10
    score = score + i * i
    If score > 100 Then Stop    ; look at i and score in the debugger
Next
Print score
```
