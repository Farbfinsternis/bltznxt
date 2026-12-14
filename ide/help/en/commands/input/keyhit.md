---
id: command.keyhit
kind: command
title: KeyHit
symbol: KeyHit
category: commands/input
summary: Returns how often a key was pressed since the last KeyHit for that key.
compat: original
see: [command.keydown, command.getkey, command.flushkeys]
aliases: [key pressed, keyboard, key press, escape, scancode]
---

## Syntax

```blitz
count = KeyHit(key)
```

## Parameters

| Parameter | Description |
|---|---|
| key | Key code from 1 to 255, as for [KeyDown](help:command.keydown). |

## Returns

The number of times the key went down since the last `KeyHit` call for the same key, usually 0 or 1. The count starts again at 0 with every call. Holding a key counts once; the repeat of a held key does not count.

`KeyHit(1)` is the usual check for Escape at the end of a game loop. [FlushKeys](help:command.flushkeys) sets all counts to 0.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
jumps = 0
While Not KeyHit(1)
    jumps = jumps + KeyHit(57)
    Cls
    Text 10, 10, "Press Space to jump, Escape ends."
    Text 10, 30, "Jumps: " + jumps
    Flip
Wend
End
```
