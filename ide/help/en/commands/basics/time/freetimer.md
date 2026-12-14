---
id: command.freetimer
kind: command
title: FreeTimer
symbol: FreeTimer
category: commands/basics/time
summary: Deletes a timer that was created with CreateTimer.
compat: original
see: [command.createtimer, command.waittimer]
aliases: [delete timer]
---

## Syntax

```blitz
FreeTimer handle
```

## Parameters

| Parameter | Description |
|---|---|
| handle | A timer from [CreateTimer](help:command.createtimer). Do not use it afterwards. |

## Returns

Nothing. Timers that are still there when the program ends are freed automatically.

## Example

```blitz
timer = CreateTimer(20)
For i = 1 To 20
    WaitTimer timer
Next
FreeTimer timer
Print "Done after about one second"
```
