---
id: command.joyroll
kind: command
title: JoyRoll
symbol: JoyRoll
category: commands/input
summary: Returns the roll axis of a joystick, from -180 to 180.
compat: original
see: [command.joypitch, command.joyyaw, command.joytype]
aliases: [roll, rotation, twist]
---

## Syntax

```blitz
value# = JoyRoll([port])
```

## Parameters

| Parameter | Description |
|---|---|
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

The roll (rotation about the Z axis) as a value from -180 to 180, 0 in the middle: a twist axis on a joystick that has one; a gamepad has none and returns -180. A missing axis returns -180, as in Blitz3D; a port without a device returns 0.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    If JoyType() = 0
        Text 10, 10, "No joystick connected."
    Else
        Text 10, 10, "JoyRoll: " + JoyRoll()
    EndIf
    Flip
Wend
End
```
