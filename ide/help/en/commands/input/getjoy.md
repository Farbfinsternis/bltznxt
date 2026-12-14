---
id: command.getjoy
kind: command
title: GetJoy
symbol: GetJoy
category: commands/input
summary: Returns the next joystick button that was pressed, or 0 if there is none. Does not wait.
compat: original
see: [command.waitjoy, command.joyhit]
aliases: [joystick queue, button press]
---

## Syntax

```blitz
button = GetJoy([port])
```

## Parameters

| Parameter | Description |
|---|---|
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

The number of the next pressed button from the queue of this port, or 0 if none is waiting or no device is connected.

## Example

```blitz
pressed = 0
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    If JoyType() = 0
        Text 10, 10, "No joystick connected."
    Else
        b = GetJoy()
        If b Then pressed = b
        Text 10, 10, "Last button: " + pressed
    EndIf
    Flip
Wend
End
```
