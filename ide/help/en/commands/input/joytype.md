---
id: command.joytype
kind: command
title: JoyType
symbol: JoyType
category: commands/input
summary: Returns whether a joystick is connected and what kind it is.
compat: original
see: [command.joyx, command.joydown]
aliases: [gamepad connected, controller, detect joystick, xbox]
---

## Syntax

```blitz
kind = JoyType([port])
```

## Parameters

| Parameter | Description |
|---|---|
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

| Value | Meaning |
|---|---|
| 0 | No device on this port |
| 1 | A gamepad, such as an Xbox or PlayStation controller |
| 2 | Another kind of joystick |

A gamepad that the system knows is read in the layout Blitz3D reported for an Xbox controller: left stick on X/Y, the triggers on Z, the right stick on Pitch/Yaw, the D-pad on [JoyHat](help:command.joyhat). Devices can be connected and removed while the program runs.

## Example

```blitz
For port = 0 To 3
    Select JoyType(port)
        Case 0 : Print "Port " + port + ": nothing"
        Case 1 : Print "Port " + port + ": gamepad"
        Case 2 : Print "Port " + port + ": joystick"
    End Select
Next
```
