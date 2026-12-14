---
id: command.joyyaw
kind: command
title: JoyYaw
symbol: JoyYaw
category: commands/input
summary: Returns the yaw axis of a joystick, from -180 to 180.
compat: original
see: [command.joypitch, command.joyroll, command.joytype]
aliases: [yaw, rotation, right stick, rudder]
---

## Syntax

```blitz
value# = JoyYaw([port])
```

## Parameters

| Parameter | Description |
|---|---|
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

The yaw (rotation about the Y axis) as a value from -180 to 180, 0 in the middle: the right stick left/right on a gamepad. A missing axis returns -180, as in Blitz3D; a port without a device returns 0.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    If JoyType() = 0
        Text 10, 10, "No joystick connected."
    Else
        Text 10, 10, "JoyYaw: " + JoyYaw()
    EndIf
    Flip
Wend
End
```
