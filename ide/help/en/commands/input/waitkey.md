---
id: command.waitkey
kind: command
title: WaitKey
symbol: WaitKey
category: commands/input
summary: Waits until a key is pressed and returns its character.
compat: original
see: [command.getkey, command.waitmouse, command.keyhit]
aliases: [press any key, pause, wait for key]
---

## Syntax

```blitz
WaitKey
char = WaitKey()
```

## Returns

The character of the key, as [GetKey](help:command.getkey) returns it; 0 for a key without a character. If a key was already pressed before, `WaitKey` takes it from the queue and returns at once; call [FlushKeys](help:command.flushkeys) first to wait for a new key.

Without a window, the key comes from the console. A text program whose input is not a terminal, for example in an automatic test, does not wait and returns 0.

## Example

```blitz
Graphics 640, 480, 0, 2
Text 10, 10, "Game over. Press any key."
FlushKeys
WaitKey
End
```
