---
id: command.delay
kind: command
title: Delay
symbol: Delay
category: commands/basics/time
summary: Pauses the program for a number of milliseconds.
compat: original
see: [command.millisecs, command.waittimer]
aliases: [wait, sleep, pause]
---

## Syntax

```blitz
Delay ms
```

## Parameters

| Parameter | Description |
|---|---|
| ms | How long to wait, in milliseconds. 0 or less returns at once. |

## Returns

Nothing.

While a window is open, `Delay` keeps it responsive: it handles window events at least every 100 ms, so the window can still be moved and what was drawn to the front buffer appears. To run a game loop at a steady speed, a timer from [CreateTimer](help:command.createtimer) is the better tool.

## Example

```blitz
For i = 3 To 1 Step -1
    Print i + "..."
    Delay 500
Next
Print "Go!"
```
