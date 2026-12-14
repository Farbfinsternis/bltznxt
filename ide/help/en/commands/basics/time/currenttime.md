---
id: command.currenttime
kind: command
title: CurrentTime
symbol: CurrentTime
category: commands/basics/time
summary: Returns the time of day as a string such as "14:30:05".
compat: original
see: [command.currentdate, command.millisecs]
aliases: [time, clock, hour]
---

## Syntax

```blitz
time$ = CurrentTime()
```

## Returns

The time of the computer's clock in the form `HH:MM:SS`, 24-hour clock with leading zeros. To measure how long something takes, use [MilliSecs](help:command.millisecs) instead.

## Example

```blitz
t$ = CurrentTime()
hour = Int(Left(t, 2))
If hour < 12
    Print "Good morning, it is " + t
Else
    Print "Good afternoon, it is " + t
EndIf
```
