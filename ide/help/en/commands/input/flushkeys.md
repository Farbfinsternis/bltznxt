---
id: command.flushkeys
kind: command
title: FlushKeys
symbol: FlushKeys
category: commands/input
summary: Forgets all key presses that have not been read yet.
compat: original
see: [command.keyhit, command.getkey, command.flushmouse]
aliases: [clear keyboard, reset keys, keyboard buffer]
---

## Syntax

```blitz
FlushKeys
```

## Returns

Nothing. Afterwards every [KeyHit](help:command.keyhit) returns 0 and the queue of [GetKey](help:command.getkey) and [WaitKey](help:command.waitkey) is empty. A key that is still held stays held for [KeyDown](help:command.keydown).

Call it when the game changes screen, so that a key pressed in the menu does not act in the game.

## Example

```blitz
Graphics 640, 480, 0, 2
Text 10, 10, "Loading..."
Delay 2000                    ; keys pressed now are forgotten
FlushKeys
Text 10, 30, "Ready. Press any key."
WaitKey
End
```
