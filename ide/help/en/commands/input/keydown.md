---
id: command.keydown
kind: command
title: KeyDown
symbol: KeyDown
category: commands/input
summary: Returns 1 while a key is held down, otherwise 0.
compat: original
see: [command.keyhit, command.getkey, command.flushkeys]
aliases: [key pressed, keyboard, key held, scancode, key codes]
---

## Syntax

```blitz
held = KeyDown(key)
```

## Parameters

| Parameter | Description |
|---|---|
| key | Key code from 1 to 255. The code names a key by its place on the keyboard, not by its letter: 30 is the key left of S, which is A on an English keyboard and Q on a French one. |

## Returns

1 while the key is held down, 0 if it is up or the code is not a key. Use `KeyDown` for things that last as long as the key is held, such as moving; for a single action per press use [KeyHit](help:command.keyhit).

Common key codes:

| Key | Code | Key | Code |
|---|---|---|---|
| Escape | 1 | Space | 57 |
| Enter | 28 | Backspace | 14 |
| Tab | 15 | Left Shift | 42 |
| Left Ctrl | 29 | Left Alt | 56 |
| Right Shift | 54 | Right Ctrl | 157 |
| Up | 200 | Down | 208 |
| Left | 203 | Right | 205 |
| W, A, S, D | 17, 30, 31, 32 | 1 ... 9, 0 | 2 ... 10, 11 |
| F1 ... F10 | 59 ... 68 | F11, F12 | 87, 88 |
| Numpad Enter | 156 | Delete | 211 |

The keyboard checks also handle the events of the window, so a loop that only calls `KeyDown` and `Flip` stays responsive.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
x = 320 : y = 240
While Not KeyHit(1)
    If KeyDown(203) Then x = x - 4
    If KeyDown(205) Then x = x + 4
    If KeyDown(200) Then y = y - 4
    If KeyDown(208) Then y = y + 4
    Cls
    Oval x - 10, y - 10, 20, 20
    Text 10, 10, "Arrow keys move the ball, Escape ends."
    Flip
Wend
End
```
