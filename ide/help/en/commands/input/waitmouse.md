---
id: command.waitmouse
kind: command
title: WaitMouse
symbol: WaitMouse
category: commands/input
summary: Waits until a mouse button is clicked and returns the button.
compat: original
see: [command.getmouse, command.mousewait, command.waitkey]
aliases: [click to continue, wait for click]
---

## Syntax

```blitz
WaitMouse
button = WaitMouse()
```

## Returns

1 = left, 2 = right, 3 = middle button. A click from before is taken from the queue at once; call [FlushMouse](help:command.flushmouse) first to wait for a new one. [MouseWait](help:command.mousewait) is the same command.

## Example

```blitz
Graphics 640, 480, 0, 2
Text 10, 10, "Click to start."
FlushMouse
b = WaitMouse()
If b = 2 Then Text 10, 30, "Right button: easy mode" Else Text 10, 30, "Normal mode"
Delay 1500
End
```
