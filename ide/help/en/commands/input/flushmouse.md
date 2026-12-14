---
id: command.flushmouse
kind: command
title: FlushMouse
symbol: FlushMouse
category: commands/input
summary: Forgets all mouse clicks that have not been read yet.
compat: original
see: [command.mousehit, command.getmouse, command.flushkeys]
aliases: [clear mouse, reset clicks]
---

## Syntax

```blitz
FlushMouse
```

## Returns

Nothing. Afterwards every [MouseHit](help:command.mousehit) returns 0 and the queue of [GetMouse](help:command.getmouse) and [WaitMouse](help:command.waitmouse) is empty. A held button stays held, position and wheel stay as they are.

## Example

```blitz
Graphics 640, 480, 0, 2
Text 10, 10, "Click twice quickly..."
Delay 2000
FlushMouse
Text 10, 30, "...those clicks are gone. Click once more."
WaitMouse
End
```
