---
id: command.joyz
kind: command
title: JoyZ
symbol: JoyZ
category: commands/input
summary: Returns the position of the Z axis of a joystick, from -1 to 1.
compat: original
see: [command.joyzdir, command.joytype, command.joyx]
aliases: [trigger, throttle, z axis, gamepad]
---

## Syntax

```blitz
value# = JoyZ([port])
```

## Parameters

| Parameter | Description |
|---|---|
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

A value from -1 to 1, 0 in the middle: on a gamepad both triggers together: the left trigger pushes towards 1, the right one towards -1, 0 when both are released. An axis the device does not have returns -1, as in Blitz3D; a port without a device returns 0. A stick at rest is rarely exactly 0, so ignore small values (a dead zone) or use [JoyZDir](help:command.joyzdir).

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    If JoyType() = 0
        Text 10, 10, "No joystick connected."
    Else
        Text 10, 10, "JoyZ: " + JoyZ()
    EndIf
    Flip
Wend
End
```
