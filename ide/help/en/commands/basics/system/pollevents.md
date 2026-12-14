---
id: command.pollevents
kind: command
title: PollEvents
symbol: PollEvents
category: commands/basics/system
summary: Handles waiting window, keyboard and mouse events so the window stays responsive. Rarely needed.
compat: new
see: [command.delay]
aliases: [event loop, message pump, not responding, doevents]
---

## Syntax

```blitz
PollEvents()
```

## Returns

Always 0.

`Flip`, `Delay`, `WaitTimer`, `KeyHit`, `KeyDown`, `MouseHit` and the other input commands already handle the events of the window. Call `PollEvents` only in a long loop that uses none of them, for example while computing a level, so that the system does not report the window as not responding and closing the window still works.

## Differences to Blitz3D

Blitz3D has no `PollEvents`; it handled window events only inside its own commands.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
Text 10, 10, "Computing..."
Flip
total# = 0
For i = 1 To 20000000
    total = total + Sin(i)
    If i Mod 100000 = 0 Then PollEvents()
Next
End
```
