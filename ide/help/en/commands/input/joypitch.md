---
id: command.joypitch
kind: command
title: JoyPitch
symbol: JoyPitch
category: commands/input
summary: Returns the pitch axis of a joystick, from -180 to 180.
compat: original
see: [command.joyyaw, command.joyroll, command.joytype]
aliases: [pitch, rotation, right stick]
---

## Syntax

```blitz
value# = JoyPitch([port])
```

## Parameters

| Parameter | Description |
|---|---|
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

The pitch (rotation about the X axis) as a value from -180 to 180, 0 in the middle: the right stick up/down on a gamepad. A missing axis returns -180, as in Blitz3D; a port without a device returns 0.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    If JoyType() = 0
        Text 10, 10, "No joystick connected."
    Else
        Text 10, 10, "JoyPitch: " + JoyPitch()
    EndIf
    Flip
Wend
End
```
