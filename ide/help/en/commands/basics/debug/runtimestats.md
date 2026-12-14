---
id: command.runtimestats
kind: command
title: RuntimeStats
symbol: RuntimeStats
category: commands/basics/debug
summary: Writes the number of living objects to the debug log, to find objects that are never deleted.
compat: original
see: [command.debuglog, command.stop]
aliases: [statistics, memory, objects, leaks]
---

## Syntax

```blitz
RuntimeStats
```

## Returns

Nothing. In a debug build, which the debugger of the IDE and `blitzcc -d` make, it writes `Active objects :<count>` to the debug log, as [DebugLog](help:command.debuglog) does: the number of objects of all your types (`New`) that have not been deleted. If the number keeps growing while the game runs, objects are created but never deleted. In a release build it does nothing.

## Example

```blitz
Type Bullet
    Field x#, y#
End Type

For i = 1 To 50
    b.Bullet = New Bullet
Next
RuntimeStats
Print "Created 50 bullets"
```
