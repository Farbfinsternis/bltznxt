---
id: command.showpointer
kind: command
title: ShowPointer
symbol: ShowPointer
category: commands/basics/system
summary: Shows the mouse pointer again after HidePointer.
compat: original
see: [command.hidepointer]
aliases: [show cursor, mouse pointer]
---

## Syntax

```blitz
ShowPointer
```

## Returns

Nothing. The pointer is visible over the window again and is free to leave it.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
HidePointer
While Not KeyHit(1)
    If MouseHit(1) Then ShowPointer
    If MouseHit(2) Then HidePointer
    Cls
    Text 10, 10, "Left button: show pointer, right button: hide it. Escape ends."
    Flip
Wend
End
```
