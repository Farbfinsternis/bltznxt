---
id: command.joyu
kind: command
title: JoyU
symbol: JoyU
category: commands/input
summary: Returns the position of the U axis (first slider) of a joystick, from -1 to 1.
compat: original
see: [command.joyudir, command.joytype, command.joyx]
aliases: [slider, throttle, u axis]
---

## Syntax

```blitz
value# = JoyU([port])
```

## Parameters

| Parameter | Description |
|---|---|
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

A value from -1 to 1, 0 in the middle: a slider or throttle on a joystick that has one; a gamepad has none and returns -1. An axis the device does not have returns -1, as in Blitz3D; a port without a device returns 0. A stick at rest is rarely exactly 0, so ignore small values (a dead zone) or use [JoyUDir](help:command.joyudir).

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    If JoyType() = 0
        Text 10, 10, "No joystick connected."
    Else
        Text 10, 10, "JoyU: " + JoyU()
    EndIf
    Flip
Wend
End
```
