---
id: command.joyhit
kind: command
title: JoyHit
symbol: JoyHit
category: commands/input
summary: Returns how often a joystick button was pressed since the last JoyHit for that button.
compat: original
see: [command.joydown, command.getjoy, command.flushjoy]
aliases: [joystick button, gamepad button, button press]
---

## Syntax

```blitz
count = JoyHit(button[, port])
```

## Parameters

| Parameter | Description |
|---|---|
| button | Button number from 1 to 32. On an Xbox controller: 1 A, 2 B, 3 X, 4 Y, 5 and 6 the shoulder buttons, 7 Back, 8 Start, 9 and 10 pressing the sticks. |
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

The number of presses since the last `JoyHit` call for the same button and port, usually 0 or 1.

## Example

```blitz
jumps = 0
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    If JoyType() = 0
        Text 10, 10, "No joystick connected."
    Else
        jumps = jumps + JoyHit(1)
        Text 10, 10, "Jumps: " + jumps
    EndIf
    Flip
Wend
End
```
