---
id: command.mousewait
kind: command
title: MouseWait
symbol: MouseWait
category: commands/input
summary: Same as WaitMouse; waits for a mouse click and returns the button.
compat: original
see: [command.waitmouse]
aliases: [wait for click]
---

## Syntax

```blitz
button = MouseWait()
```

## Returns

1 = left, 2 = right, 3 = middle button, exactly as [WaitMouse](help:command.waitmouse).

## Example

```blitz
Graphics 640, 480, 0, 2
Text 10, 10, "Click to end."
MouseWait
End
```
