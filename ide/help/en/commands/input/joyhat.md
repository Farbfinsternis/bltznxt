---
id: command.joyhat
kind: command
title: JoyHat
symbol: JoyHat
category: commands/input
summary: Returns the direction of the hat switch or D-pad of a joystick in degrees, or -1.
compat: original
see: [command.joyxdir, command.joytype]
aliases: [d-pad, dpad, pov, hat switch, cross]
---

## Syntax

```blitz
angle = JoyHat([port])
```

## Parameters

| Parameter | Description |
|---|---|
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

The direction in degrees, clockwise from up: 0 up, 45 up right, 90 right, 135, 180 down, 225, 270 left, 315 up left. -1 when nothing is pressed or the device has no hat. On a gamepad this is the D-pad. A port without a device returns 0.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    If JoyType() = 0
        Text 10, 10, "No joystick connected."
    Else
        hat = JoyHat()
        If hat = -1 Then Text 10, 10, "D-pad: released" Else Text 10, 10, "D-pad: " + hat + " degrees"
    EndIf
    Flip
Wend
End
```
