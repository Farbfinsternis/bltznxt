---
id: command.waittimer
kind: command
title: WaitTimer
symbol: WaitTimer
category: commands/basics/time
summary: Waits for the next tick of a timer and returns how many ticks have passed.
compat: original
see: [command.createtimer, command.freetimer, command.delay]
aliases: [frame rate, fps, frame limiter, vsync]
---

## Syntax

```blitz
ticks = WaitTimer(handle)
```

## Parameters

| Parameter | Description |
|---|---|
| handle | A timer from [CreateTimer](help:command.createtimer). |

## Returns

The number of ticks since the last call. Normally that is 1: `WaitTimer` sleeps until the next tick. If the program was too slow and missed ticks, it returns at once with the number of ticks that passed, so the game can catch up by updating its logic that many times.

## Example

```blitz
; A loop at 50 updates per second that catches up when it falls behind
timer = CreateTimer(50)
updates = 0
Repeat
    ticks = WaitTimer(timer)
    For i = 1 To ticks
        updates = updates + 1    ; game logic goes here
    Next
Until updates >= 100
FreeTimer timer
Print updates + " updates in about two seconds"
```
