---
id: command.joyx
kind: command
title: JoyX
symbol: JoyX
category: commands/input
summary: Returns the position of the horizontal axis of a joystick, from -1 to 1.
compat: original
see: [command.joyxdir, command.joytype]
aliases: [joystick x, stick, gamepad, analog]
---

## Syntax

```blitz
value# = JoyX([port])
```

## Parameters

| Parameter | Description |
|---|---|
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

A value from -1 to 1, 0 in the middle: the left stick left/right on a gamepad; -1 is left, 1 is right. An axis the device does not have returns -1, as in Blitz3D; a port without a device returns 0. A stick at rest is rarely exactly 0, so ignore small values (a dead zone) or use [JoyXDir](help:command.joyxdir).

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    If JoyType() = 0
        Text 10, 10, "No joystick connected."
    Else
        Text 10, 10, "JoyX: " + JoyX()
    EndIf
    Flip
Wend
End
```
