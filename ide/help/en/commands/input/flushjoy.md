---
id: command.flushjoy
kind: command
title: FlushJoy
symbol: FlushJoy
category: commands/input
summary: Forgets all joystick button presses that have not been read yet, on every port.
compat: original
see: [command.joyhit, command.getjoy, command.flushkeys]
aliases: [clear joystick, reset buttons]
---

## Syntax

```blitz
FlushJoy
```

## Returns

Nothing. Afterwards every [JoyHit](help:command.joyhit) returns 0 and the queues of [GetJoy](help:command.getjoy) and [WaitJoy](help:command.waitjoy) are empty, on all ports. Held buttons stay held.

## Example

```blitz
Graphics 640, 480, 0, 2
Text 10, 10, "Loading..."
Delay 1000
FlushJoy
FlushKeys
Text 10, 30, "Ready."
Delay 1000
End
```
