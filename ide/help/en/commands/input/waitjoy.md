---
id: command.waitjoy
kind: command
title: WaitJoy
symbol: WaitJoy
category: commands/input
summary: Waits until a joystick button is pressed and returns its number.
compat: original
see: [command.getjoy, command.joywait, command.waitkey]
aliases: [press start, wait for button]
---

## Syntax

```blitz
button = WaitJoy([port])
```

## Parameters

| Parameter | Description |
|---|---|
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

The number of the pressed button. Without a device on the port, `WaitJoy` returns 0 at once instead of waiting forever, and it also returns 0 if the device is removed while it waits. [JoyWait](help:command.joywait) is the same command.

## Example

```blitz
Graphics 640, 480, 0, 2
If JoyType() = 0
    Text 10, 10, "No joystick. Press a key."
    WaitKey
Else
    Text 10, 10, "Press a button on the joystick."
    b = WaitJoy()
    Text 10, 30, "Button " + b
    Delay 1500
EndIf
End
```
