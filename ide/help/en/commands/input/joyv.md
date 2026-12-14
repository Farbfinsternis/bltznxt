---
id: command.joyv
kind: command
title: JoyV
symbol: JoyV
category: commands/input
summary: Returns the position of the V axis (second slider) of a joystick, from -1 to 1.
compat: original
see: [command.joyvdir, command.joytype, command.joyx]
aliases: [slider, v axis]
---

## Syntax

```blitz
value# = JoyV([port])
```

## Parameters

| Parameter | Description |
|---|---|
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

A value from -1 to 1, 0 in the middle: a second slider on a joystick that has one; a gamepad has none and returns -1. An axis the device does not have returns -1, as in Blitz3D; a port without a device returns 0. A stick at rest is rarely exactly 0, so ignore small values (a dead zone) or use [JoyVDir](help:command.joyvdir).

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    If JoyType() = 0
        Text 10, 10, "No joystick connected."
    Else
        Text 10, 10, "JoyV: " + JoyV()
    EndIf
    Flip
Wend
End
```
