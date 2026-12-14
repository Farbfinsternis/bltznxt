---
id: command.getkey
kind: command
title: GetKey
symbol: GetKey
category: commands/input
summary: Returns the character of the next key that was pressed, or 0 if there is none. Does not wait.
compat: original
see: [command.waitkey, command.keyhit, command.flushkeys]
aliases: [typed character, ascii, keyboard text, text entry]
---

## Syntax

```blitz
char = GetKey()
```

## Returns

The character code of the next key from the keyboard queue, or 0 if no key is waiting. `GetKey` does not wait, so it fits into a game loop.

The code is the character the key types with the current keyboard layout and the state of Shift, Ctrl and Alt: `a` 97, `A` 65, `!` 33, `ä` 228. Some keys have fixed codes:

| Key | Code | Key | Code |
|---|---|---|---|
| Backspace | 8 | Home | 1 |
| Tab | 9 | End | 2 |
| Enter | 13 | Insert | 3 |
| Escape | 27 | Delete | 4 |
| Right | 30 | Page Up | 5 |
| Left | 31 | Page Down | 6 |
| Up | 28 | Down | 29 |

A key without a character, such as F1 or Shift alone, gives 0 and is taken from the queue all the same. Ctrl with a letter gives 1 to 26.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
name$ = ""
Repeat
    key = GetKey()
    If key = 8 And Len(name) > 0 Then name = Left(name, Len(name) - 1)
    If key >= 32 And Len(name) < 20 Then name = name + Chr(key)
    Cls
    Text 10, 10, "Type your name, Enter ends: " + name + "_"
    Flip
Until key = 13
End
```
