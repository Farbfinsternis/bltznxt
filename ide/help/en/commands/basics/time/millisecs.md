---
id: command.millisecs
kind: command
title: MilliSecs
symbol: MilliSecs
category: commands/basics/time
summary: Returns a clock in milliseconds, for measuring time and timing game logic.
compat: changed
since: 0.11.0
see: [command.delay, command.createtimer, command.seedrnd]
aliases: [milliseconds, timer, clock, ticks, elapsed time]
---

## Syntax

```blitz
ms = MilliSecs()
```

## Returns

A time in milliseconds. Only the difference between two values means something: `MilliSecs() - start` is the time that passed in between. The starting value is different on every run, so `SeedRnd MilliSecs()` gives new random numbers each time.

The value is a 32-bit integer. If the same program runs for more than 21.7 days without a break, it turns negative. Differences stay correct across that point, so check deadlines with `If MilliSecs() - until >= 0` rather than `If MilliSecs() >= until`.

While the debugger holds the program, the clock stops too.

## Differences to Blitz3D

Blitz3D returns the computer's uptime, which turns negative after 24.8 days of uptime and breaks every `If MilliSecs() < until` for weeks. BLTZNXT counts from the start of the program, beginning at a value between 0 and 3.1 days taken from the uptime. To test a program at the wrap, set the environment variable `BLTZNXT_MILLISECS_START`, for example to `2147480000`.

## Example

```blitz
start = MilliSecs()
Delay 250
Print "Delay 250 took " + (MilliSecs() - start) + " ms"
```
