---
id: command.joydown
kind: command
title: JoyDown
symbol: JoyDown
category: commands/input
summary: Returns 1 while a joystick button is held down, otherwise 0.
compat: original
see: [command.joyhit, command.getjoy]
aliases: [joystick button, gamepad button, fire button]
---

## Syntax

```blitz
held = JoyDown(button[, port])
```

## Parameters

| Parameter | Description |
|---|---|
| button | Button number from 1 to 32. On an Xbox controller: 1 A, 2 B, 3 X, 4 Y, 5 and 6 the shoulder buttons, 7 Back, 8 Start, 9 and 10 pressing the sticks. |
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

1 while the button is held, otherwise 0. For one action per press use [JoyHit](help:command.joyhit).

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    If JoyType() = 0
        Text 10, 10, "No joystick connected."
    Else
        If JoyDown(1) Then Text 10, 10, "Firing!" Else Text 10, 10, "Hold button 1 to fire."
    EndIf
    Flip
Wend
End
```
