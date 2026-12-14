---
id: command.createtimer
kind: command
title: CreateTimer
symbol: CreateTimer
category: commands/basics/time
summary: Creates a timer that ticks a given number of times per second, to run a loop at a steady speed.
compat: original
see: [command.waittimer, command.freetimer, command.millisecs]
aliases: [frame rate, fps, frame limiter, ticks]
---

## Syntax

```blitz
timer = CreateTimer(hz)
```

## Parameters

| Parameter | Description |
|---|---|
| hz | Ticks per second. Values below 1 count as 1. The interval is rounded down to whole milliseconds: `CreateTimer(60)` ticks every 16 ms, about 62.5 times per second. |

## Returns

The handle of the new timer. Pass it to [WaitTimer](help:command.waittimer) in the main loop and to [FreeTimer](help:command.freetimer) when you are done.

## Example

```blitz
; Count down at 10 ticks per second
timer = CreateTimer(10)
For i = 10 To 1 Step -1
    WaitTimer timer
    Print i
Next
FreeTimer timer
Print "One second has passed"
```
