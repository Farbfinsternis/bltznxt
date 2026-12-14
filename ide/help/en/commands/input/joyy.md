---
id: command.joyy
kind: command
title: JoyY
symbol: JoyY
category: commands/input
summary: Returns the position of the vertical axis of a joystick, from -1 to 1.
compat: original
see: [command.joyydir, command.joytype, command.joyx]
aliases: [joystick y, stick, gamepad, analog]
---

## Syntax

```blitz
value# = JoyY([port])
```

## Parameters

| Parameter | Description |
|---|---|
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

A value from -1 to 1, 0 in the middle: the left stick up/down on a gamepad; -1 is up, 1 is down. An axis the device does not have returns -1, as in Blitz3D; a port without a device returns 0. A stick at rest is rarely exactly 0, so ignore small values (a dead zone) or use [JoyYDir](help:command.joyydir).

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    If JoyType() = 0
        Text 10, 10, "No joystick connected."
    Else
        Text 10, 10, "JoyY: " + JoyY()
    EndIf
    Flip
Wend
End
```
